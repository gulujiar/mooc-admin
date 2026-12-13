import tempfile
from pathlib import Path
import unittest

from plan_course import plan, read_captions, quantize, write_outputs


class TimingTests(unittest.TestCase):
    def setUp(self):
        self.cues=[{'start':50,'end':75,'text':'第一句'}, {'start':125,'end':150,'text':'第二句'},
                   {'start':200,'end':225,'text':'第三句'}]

    def test_ripple_preserves_words_and_gives_exact_breaths(self):
        data=plan(self.cues,25,intro_frames=10,outro_frames=20)
        self.assertEqual(data['sequenceFrames'],171)
        self.assertEqual(data['captions'][0]['bodyStart'],25)
        self.assertEqual(data['bodyFrames']-data['captions'][-1]['bodyEnd'],25)
        for c in data['captions']:
            self.assertEqual(c['bodyEnd']-c['bodyStart'],c['end']-c['start'])
            self.assertEqual(c['sequenceStart']-c['bodyStart'],10)
        for a,b in zip(data['captions'],data['captions'][1:]):
            self.assertEqual(b['bodyStart']-a['bodyEnd'],8)

    def test_page_scope_leaves_an_unrelated_pause(self):
        data=plan(self.cues,25,scope='changes',changes=[100])
        self.assertEqual(len(data['cuts']),1)
        a,b,c=data['captions']
        self.assertEqual(b['bodyStart']-a['bodyEnd'],8)
        self.assertEqual(c['bodyStart']-b['bodyEnd'],50)
        with self.assertRaises(ValueError):plan(self.cues,25,scope='changes')
        self.assertEqual(len(plan(self.cues,25,scope='none')['cuts']),0)

    def test_audible_gap_is_preserved_and_flagged(self):
        data=plan(self.cues,25,audio_checker=lambda a,b,ranges:[-70,-20])
        self.assertEqual(data['status'],'needs_review')
        self.assertEqual(len(data['rejectedCuts']),1)
        b,c=data['captions'][1:]
        self.assertEqual(c['bodyStart']-b['bodyEnd'],50)

    def test_short_preroll_is_padded_and_speech_preroll_refused(self):
        cues=[{'start':10,'end':50,'text':'开始'}]
        data=plan(cues,25,opening='source',audio_checker=lambda a,b,ranges:[-80])
        self.assertEqual(data['bodyPrefixFrames'],15)
        self.assertEqual(data['captions'][0]['bodyStart'],25)
        self.assertEqual(data['keeps'][0]['sourceStart'],0)
        with self.assertRaises(ValueError):plan(cues,25,opening='source',audio_checker=lambda a,b,ranges:[-20])

    def test_bom_multiline_offset_and_srt_roundtrip(self):
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/'source.srt'
            path.write_text('\ufeff1\n00:00:02,000 --> 00:00:03,000\n中文\n第二行\n',encoding='utf8')
            cues=read_captions(path,25,offset=-1)
            self.assertEqual(cues,[{'start':25,'end':50,'text':'中文\n第二行'}])
            data=plan(cues,25,intro_frames=10)
            write_outputs(data,Path(directory)/'out')
            retimed=read_captions(Path(directory)/'out/retimed.srt',25)
            self.assertEqual(retimed,[{'start':35,'end':60,'text':'中文\n第二行'}])

    def test_overlapping_subtitles_are_rejected(self):
        with tempfile.TemporaryDirectory() as directory:
            path=Path(directory)/'overlap.srt'
            path.write_text('1\n00:00:01,000 --> 00:00:03,000\n一\n\n2\n00:00:02,000 --> 00:00:04,000\n二\n',encoding='utf8')
            with self.assertRaises(ValueError):read_captions(path,25)
        self.assertEqual(quantize('1.02',25),26)


if __name__=='__main__':
    unittest.main()
