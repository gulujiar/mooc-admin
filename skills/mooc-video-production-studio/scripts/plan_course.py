"""Plan subtitle-preserving MOOC ripple edits; no media is modified or rendered."""
import argparse
from array import array
import csv
from decimal import Decimal, ROUND_HALF_UP
import json
import math
from pathlib import Path
import re
import subprocess
import sys

STAMP = r'\d{1,3}:\d{2}:\d{2}[,.]\d{1,3}'
TIMING = re.compile(rf'^\s*({STAMP})\s*-->\s*({STAMP})(?:\s+.*)?$')


def quantize(seconds, fps):
    return int((Decimal(str(seconds))*fps).to_integral_value(rounding=ROUND_HALF_UP))


def seconds(value):
    h, m, s = value.replace(',', '.').split(':')
    if int(m) >= 60 or Decimal(s) >= 60:
        raise ValueError(f'Invalid timestamp: {value}')
    return int(h)*3600 + int(m)*60 + Decimal(s)


def read_captions(path, fps, offset=0):
    cues = []
    text = Path(path).read_text(encoding='utf-8-sig').replace('\r\n','\n')
    for block in re.split(r'\n\s*\n', text.strip()):
        lines = block.splitlines()
        match = next(((i, TIMING.fullmatch(line)) for i,line in enumerate(lines) if '-->' in line), None)
        if match is None or match[1] is None:
            raise ValueError('Malformed SRT block; expected an explicit start --> end line.')
        index, timing = match
        start = quantize(seconds(timing[1])+Decimal(str(offset)), fps)
        end = quantize(seconds(timing[2])+Decimal(str(offset)), fps)
        content = '\n'.join(lines[index+1:]).strip()
        if start < 0 or end <= start or not content:
            raise ValueError(f'Invalid caption interval/content near {timing[1]}')
        if cues and start < cues[-1]['end']:
            raise ValueError('SRT overlaps or is out of order after frame quantization; inspect its timebase.')
        cues.append({'start':start,'end':end,'text':content})
    if not cues:
        raise ValueError('SRT contains no captions.')
    return cues


def read_changes(path):
    if path is None:
        return []
    data = json.loads(Path(path).read_text(encoding='utf-8-sig'))
    if isinstance(data, dict):
        data = data.get('changeFrames', data.get('steps'))
    if not isinstance(data,list):
        raise ValueError('Changes must be a list, {changeFrames:[...]}, or {steps:[{sourceFrame:...}]}.')
    result = []
    for item in data:
        value = item.get('sourceFrame') if isinstance(item,dict) else item
        if isinstance(value,bool) or not isinstance(value,int) or value < 0:
            raise ValueError('Each change must use an integer sourceFrame in the selected FPS timebase.')
        result.append(value)
    return sorted(set(result))


def quiet_levels(media, source_start, source_end, ranges, fps):
    """Decode only the required original audio window; return RMS dBFS per range."""
    sample_rate = 16000
    result = subprocess.run(['ffmpeg','-v','error','-ss',str(source_start/fps),'-t',str((source_end-source_start)/fps),
        '-i',str(media),'-vn','-f','f32le','-ac','2','-ar',str(sample_rate),'-'],capture_output=True)
    if result.returncode:
        raise ValueError('Audio verification failed: '+result.stderr.decode('utf-8',errors='replace')[-1600:])
    pcm = array('f'); pcm.frombytes(result.stdout)
    if sys.byteorder != 'little':
        pcm.byteswap()
    levels=[]
    for start,end in ranges:
        left=round((start-source_start)/fps*sample_rate)*2; right=round((end-source_start)/fps*sample_rate)*2
        if left<0 or right>len(pcm)+32 or right<=left:
            raise ValueError('Audio is shorter than the required subtitle/range window.')
        samples=pcm[left:min(right,len(pcm))]
        # Check the louder channel. Downmixing can cancel opposite-phase speech.
        rms=max(math.sqrt(math.fsum(x*x for x in samples[channel::2])/len(samples[channel::2])) for channel in (0,1))
        levels.append(round(20*math.log10(max(rms,1e-8)),3))
    return levels


def plan(cues, fps, intro_frames=0, outro_frames=0, pause_frames=8, min_gap_frames=12,
         breath_frames=25, scope='all', changes=(), change_window=9, opening='freeze', audio_checker=None, quiet_db=-45):
    if fps<=0 or min(intro_frames,outro_frames,breath_frames)<0 or pause_frames<1 or min_gap_frames<=pause_frames:
        raise ValueError('Use positive FPS/pause; nonnegative lengths; minimum gap longer than retained pause.')
    if scope not in ('all','changes','none') or opening not in ('freeze','source'):
        raise ValueError('Invalid pause scope or opening mode.')
    if scope=='changes' and not changes:
        raise ValueError('Page-change scope needs verified source-frame change anchors.')
    first,last=cues[0]['start'],cues[-1]['end']
    source_start=max(0,first-breath_frames) if opening=='source' else first
    prefix=breath_frames-(first-source_start)
    candidates=[]
    if scope!='none':
        for before,after in zip(cues,cues[1:]):
            gap_start,gap_end=before['end'],after['start']
            nearby=[f for f in changes if gap_start-change_window<=f<=gap_end+change_window]
            if gap_end-gap_start<min_gap_frames or (scope=='changes' and not nearby):
                continue
            candidates.append({'start':gap_start+pause_frames//2,'end':gap_end-(pause_frames-pause_frames//2),
                'gapStart':gap_start,'gapEnd':gap_end,'before':before['text'],'after':after['text'],
                'matchedChangeFrames':nearby})
    cuts,rejected=[],[]
    opening_check=[(source_start,first)] if opening=='source' and source_start<first else []
    if audio_checker:
        levels=audio_checker(source_start,last,[(c['start'],c['end']) for c in candidates]+opening_check)
        if len(levels)!=len(candidates)+len(opening_check):
            raise ValueError('Audio checker returned an incomplete result.')
        if opening_check and levels[-1]>quiet_db:
            raise ValueError('Opening preroll contains sound; inspect it or use --opening freeze.')
        for cut,level in zip(candidates,levels):
            cut['rmsDbFS']=level
            (cuts if level<=quiet_db else rejected).append(cut)
    else:
        cuts=candidates

    def mapped(frame):
        frame=max(source_start,min(last,frame))
        return prefix+frame-source_start-sum(max(0,min(frame,c['end'])-c['start']) for c in cuts)

    keeps=[]; cursor=source_start; body_cursor=prefix
    for cut in [*cuts,{'start':last,'end':last}]:
        if cut['start']>cursor:
            length=cut['start']-cursor
            keeps.append({'sourceStart':cursor,'sourceEnd':cut['start'],'bodyStart':body_cursor,'bodyEnd':body_cursor+length})
            body_cursor+=length
        cursor=cut['end']
    captions=[{**c,'bodyStart':mapped(c['start']),'bodyEnd':mapped(c['end']),
        'sequenceStart':intro_frames+mapped(c['start']),'sequenceEnd':intro_frames+mapped(c['end'])} for c in cues]
    for c in captions:
        if c['bodyEnd']-c['bodyStart']!=c['end']-c['start']:
            raise ValueError('An edit intersects a caption; refusing to shorten spoken content.')
    for cut in cuts:
        cut['sequenceFrame']=intro_frames+mapped(cut['start'])
    body=body_cursor+breath_frames
    return {'version':1,'fps':fps,'status':('needs_review' if rejected else 'audio_checked') if audio_checker else 'draft_unchecked_audio',
        'pauseScope':scope,'pauseFrames':pause_frames,'introFrames':intro_frames,'outroFrames':outro_frames,
        'sourceStartFrame':source_start,'sourceEndFrame':last,'bodyPrefixFrames':prefix,
        'openingBreathFrames':breath_frames,'closingBreathFrames':breath_frames,
        'opening':{'kind':opening,'sourceStart':source_start,'sourceEnd':first,'syntheticPrefixFrames':prefix},
        'closing':{'kind':'silent-freeze','sourceFrame':last-1,'bodyStart':body_cursor,'bodyEnd':body},
        'speechEndFrame':body_cursor,'bodyFrames':body,'sequenceFrames':intro_frames+body+outro_frames,
        'removedFrames':sum(c['end']-c['start'] for c in cuts),'cuts':cuts,'rejectedCuts':rejected,'keeps':keeps,'captions':captions}


def srt_stamp(frame,fps):
    milliseconds=quantize(Decimal(frame)/fps,1000)
    h,remainder=divmod(milliseconds,3600000); m,remainder=divmod(remainder,60000); s,ms=divmod(remainder,1000)
    return f'{h:02}:{m:02}:{s:02},{ms:03}'


def write_outputs(data,directory):
    directory=Path(directory); directory.mkdir(parents=True,exist_ok=True)
    path=directory/'time-remap.json'; temp=path.with_suffix('.json.tmp')
    temp.write_text(json.dumps(data,ensure_ascii=False,indent=2),encoding='utf-8'); temp.replace(path)
    fps=data['fps']
    text='\n\n'.join(f'{i}\n{srt_stamp(c["sequenceStart"],fps)} --> {srt_stamp(c["sequenceEnd"],fps)}\n{c["text"]}' for i,c in enumerate(data['captions'],1))+'\n'
    (directory/'retimed.srt').write_text(text,encoding='utf-8')
    with (directory/'pause-edits.csv').open('w',encoding='utf-8-sig',newline='') as f:
        writer=csv.writer(f); writer.writerow(['sourceGapStartSeconds','sourceGapEndSeconds','retainedSeconds','removedSeconds','sequenceCutSeconds','before','after'])
        for cut in data['cuts']:
            writer.writerow([cut['gapStart']/fps,cut['gapEnd']/fps,data['pauseFrames']/fps,(cut['end']-cut['start'])/fps,cut['sequenceFrame']/fps,cut['before'],cut['after']])


def main():
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--srt',required=True,type=Path); parser.add_argument('--out',required=True,type=Path)
    parser.add_argument('--fps',type=int,default=25); parser.add_argument('--source-offset-seconds',type=Decimal,default=Decimal(0))
    parser.add_argument('--intro-frames',type=int,default=0); parser.add_argument('--outro-frames',type=int,default=0)
    parser.add_argument('--keep-pause',type=Decimal,default=Decimal('.32')); parser.add_argument('--min-gap',type=Decimal,default=Decimal('.48'))
    parser.add_argument('--breath',type=Decimal,default=Decimal(1)); parser.add_argument('--pause-scope',choices=['changes','all','none'],default='changes')
    parser.add_argument('--change-frames',type=Path); parser.add_argument('--change-window',type=Decimal,default=Decimal('.36'))
    parser.add_argument('--opening',choices=['freeze','source'],default='freeze')
    parser.add_argument('--voice',type=Path); parser.add_argument('--verify-audio',action='store_true'); parser.add_argument('--quiet-db',type=float,default=-45)
    args=parser.parse_args()
    if args.fps<=0 or not math.isfinite(args.quiet_db) or args.quiet_db>=0:
        parser.error('FPS must be positive and quiet-db finite and negative.')
    if args.verify_audio and args.voice is None:
        parser.error('--verify-audio needs --voice pointing to the original audio/video.')
    try:
        cues=read_captions(args.srt,args.fps,args.source_offset_seconds)
        checker=(lambda a,b,ranges:quiet_levels(args.voice,a,b,ranges,args.fps)) if args.verify_audio else None
        data=plan(cues,args.fps,args.intro_frames,args.outro_frames,quantize(args.keep_pause,args.fps),
            quantize(args.min_gap,args.fps),quantize(args.breath,args.fps),args.pause_scope,
            read_changes(args.change_frames),quantize(args.change_window,args.fps),args.opening,checker,args.quiet_db)
        data['srtPath']=str(args.srt.resolve()); data['sourceOffsetSeconds']=str(args.source_offset_seconds)
        if args.voice:
            data['voicePath']=str(args.voice.resolve())
        write_outputs(data,args.out)
    except (ValueError,OSError,ArithmeticError) as error:
        parser.exit(2,str(error)+'\n')
    print(json.dumps({'status':data['status'],'captions':len(cues),'shortenedPauses':len(data['cuts']),
        'rejectedCuts':len(data['rejectedCuts']),'removedSeconds':data['removedFrames']/args.fps,
        'sequenceSeconds':data['sequenceFrames']/args.fps,'output':str(args.out.resolve())},ensure_ascii=True))


if __name__=='__main__':
    main()
