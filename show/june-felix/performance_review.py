"""Build or verify the local performance player from the studio clips and a completed audit."""
import argparse
import csv
import hashlib
import io
import json
from pathlib import Path
import subprocess

import numpy as np
from check_releases import release

HERE = Path(__file__).resolve().parent
ROOT = HERE.parents[1]
AUDIT = ROOT/'out/june-felix/qa'
REVIEW = HERE/'review/performances'
SAMPLES = 44100//30

# The old meshes are retained in Git. Keep only the apertures for
# frames on screen in the matched pairs, in hundredths of a millimetre.
ORIGINAL = json.loads((HERE/'comparison-gaps.json').read_text())
PAIRS = ORIGINAL['takes']
if ORIGINAL['revision'] != '46cafa68f' or ORIGINAL['unit'] != '0.01 mm':
    raise ValueError('Unexpected source of the comparison curves')


TAKES = {
    'Tonight': ('Maybe. Split the difference.',
        'Listen for the P in June’s “Split”. On “smarter”, Felix used to open four frames '
        'early. Select “smarter” below to compare the two openings on one recording.'
    ),
    'Years': ('The people building it',
        'June opens briefly between “people” and “building”. Look for the small release between '
        'the P and the B. '
    ),
    'Waiting': ('Nobody’s waiting',
        'The second “nobody” leads into a tight, rounded W. Watch June’s eyes on the way into '
        '“waiting”. '
    ),
    'Every': ('Every trick',
        'June starts “every” with a clear, open vowel. Follow her lower lip up to the teeth for '
        'the V. '
    ),
    'Technology': ('Every big technology',
        'Compare the V in Felix’s “Every” with June’s. Here the lip has to meet the teeth, '
        'release, then close completely for “big”. '
    ),
    'Fleece-vest': ('A fleece vest!',
        'After June’s congratulations, Felix takes a breath. Watch his lower lip meet the teeth '
        'on “fleece” and “vest”. '
    ),
    'Making': ('Making excellent points',
        'Follow the air that escapes before Felix starts to answer. His lips meet for the M and '
        'release into “making”. '
    ),
    'Quiet': ('Keep it down',
        'Felix drops to a whisper when he says Ada’s name. Watch how little he needs to open '
        'his jaw before “asleep”. '
    ),
    'Thermostat': ('Does your thermostat want…?',
        'June purses her lips for “want”. Listen to how Felix waits before he commits to “in a '
        'sense”. '
    ),
    'Time': ('Once upon a…',
        'Follow June’s pause, Felix’s answer and the instant she picks up his last word. '
    ),
    'End': ('How does it end?',
        'Felix searches her face before he asks. Watch where June looks as she finishes “the '
        'easy call”. '
    ),
    'Ow': ('Okay. Ow.',
        'Felix’s reaction starts in his eyes. Follow his jaw through the second vowel. '
    ),
    'Live': ('Live from the kitchen table',
        'Watch the spoon on June’s introduction and listen for Felix’s laugh inside “Oh no”. '
    ),
    'Cope': ('The one I’ve got',
        'Watch the breath between the laugh and “it’s”. Felix is tired when the smile returns. '
    ),
    'Idea': ('That’s the idea',
        'Mr Okafor speaks off camera. Follow Felix’s gaze and the hand that comes up with his '
        'answer. '
    ),
    'English': ('In English',
        'Felix turns back to June before she cuts in. Watch the eyes lead the turn. '
    ),
    'Everyone': ('Everyone dies',
        'Watch Felix hesitate before “dies” and June take in what he has just said. '
    ),
    'Our': ('Our security?',
        'Watch June pick up the pronoun. Felix looks down at the offer before changing “our” to '
        '“their”. '
    ),
    'Engineering': ('That’s engineering',
        'Track the pauses after “crashed” and “fell”, then the changes in Felix’s hands as he '
        'builds his argument. '
    ),
    'Alchemist': ('The alchemist',
        'Listen for the breath between June’s answer and Felix’s “So, yes”. '
    ),
    'Teakettle': ('Safe as a teakettle',
        'Listen for two catches in Felix’s breath. The smile hangs on through “safe” and falls '
        'away before “fine”. '
    ),
    'Plane': ('Would you put her on that plane?',
        'June weighs both possibilities before she asks the question. Watch the two P sounds in '
        '“put” and “plane”. '
    ),
    'Silver': ('Silver?',
        'One corner of Felix’s mouth lifts as he tries a last joke. Watch June’s expression '
        'change on “last”. '
    ),
    'Treaty': ('Good enough',
        'Follow the change of direction between “Not perfect” and “Good enough”. '
    ),
    'Tea': ('So, tea.',
        'Felix laughs before “five in the morning”. Watch how long June lets his answer stand '
        'before she repeats the offer. '
    ),
    'Prize': ('The prize',
        'Watch the counting hand rise on “itself”, leaving the corner of June’s mouth clear. '
    ),
    'Point': ('Then you’re making it up!',
        'From the vertical camera, follow the line from Felix’s eyes through the point of his '
        'finger. '
    ),
    'Ada': ('Don’t use Ada',
        'Watch Felix set the two warnings apart. His finger points at June on each “don’t”, '
        'then softens. '
    ),
    'First': ('Then I’ll go first',
        'Watch the timing of Felix’s raised hand against his first word. '
    ),
    'Knock': ('A knock at the door',
        'On the first knock, June stops laughing. Follow the spoon as she turns. Felix looks '
        'toward the door, then back at her. '
    ),
    'Offer': ('And every year it pays more',
        'Felix turns over the letter. His eyes leave the paper on “every” and reach June on '
        '“year”. '
    ),
    'Typing': ('Two keystrokes',
        'June taps two adjacent keys as Felix speaks. The second shot is his reply to the '
        'thought. '
    ),
    'Scroll': ('A flick and a return',
        'Watch the pad of June’s index finger on the trackpad. She lifts it on each return. '
    ),
    'Pour': ('The pour',
        'Follow the water from June’s kettle into the cup. Her wrist straightens as the pour '
        'stops. She looks up at Felix before she lets go. '
    ),
    'Teacup': ('The hand on the cup',
        'Follow June’s fingers around the glaze as she says “Nobody knows”. The camera stays '
        'with the cup. '
    ),
}


def csv_rows(name):
    with (AUDIT/name).open(encoding='utf-8') as f:
        yield from csv.DictReader(f)


def audio(path):
    raw = subprocess.check_output([
        'ffmpeg','-nostdin','-v','error','-threads','1','-i',path,
        '-ac','1','-ar','44100','-f','f32le','-'])
    return np.frombuffer(raw,dtype='<f4')


def sync_check(voice, recording):
    """Cross-correlate each third separately to catch drift through a cut."""
    size = len(recording)
    if not size or abs(len(voice)-size)>1024:
        raise ValueError('Wrong decoded soundtrack length')
    results = []
    n = min(len(voice),size)
    for a,b in [(0,n),(0,n//3),(n//3,2*n//3),(2*n//3,n)]:
        x, y = voice[a:b], recording[a:b]
        corr = np.corrcoef(x,y)[0,1]
        if not corr>.984:
            raise ValueError(f'The soundtrack differs at sample {a} (r={corr:.5f})')
        length = 1 << (2*len(x)-2).bit_length()
        spectrum = np.fft.rfft(x,length)*np.fft.rfft(y[::-1],length)
        lag = int(np.argmax(np.fft.irfft(spectrum)))-len(x)+1
        if abs(lag)>1:
            raise ValueError(f'The soundtrack is displaced by {lag} samples')
        results.append((lag,round(float(corr),6)))
    return results


def picture_clock(stream, frames, count):
    """Require the decoded picture on each 1/30 s tick, including across cuts."""
    num, den = map(int, stream['time_base'].split('/'))
    if (min(num, den, count) <= 0 or len(frames) != count or
            int(stream['duration_ts'])*num*30 != count*den):
        raise ValueError('The picture does not span the requested frames')
    for i, frame in enumerate(frames):
        if int(frame.get('pts', -1))*num*30 != i*den:
            raise ValueError(f'Off-clock picture at frame {i}')


def media(path, scene, start, count):
    query = 'codec_type,codec_name,avg_frame_rate,width,height,nb_frames,sample_rate,channels,duration,start_time'
    probe = subprocess.check_output(['ffprobe','-v','error','-show_entries','stream='+query,
                                     '-of','json',path])
    video, sound = json.loads(probe)['streams']
    if (video['codec_type']!='video' or sound['codec_type']!='audio' or
            video['codec_name']!='h264' or video['avg_frame_rate']!='30/1' or
            int(video['nb_frames'])!=count or sound['codec_name']!='aac' or
            int(sound['sample_rate'])!=44100 or sound['channels']!=2 or
            abs(float(sound['duration'])-count/30)>.005 or
            float(sound['start_time'])!=0 or float(video['start_time'])!=0):
        raise ValueError('Wrong streams in '+path.name)
    decoded = json.loads(subprocess.check_output([
        'ffprobe','-v','error','-threads','1','-select_streams','v:0',
        '-show_entries','stream=time_base,duration_ts:frame=pts','-of','json',path]))
    picture_clock(decoded['streams'][0], decoded['frames'], count)
    reference = audio(ROOT/f'public/show/audio/book-{scene}.m4a')
    x = reference[start*SAMPLES:(start+count)*SAMPLES]
    if len(x)!=count*SAMPLES:
        raise ValueError('Take ends after its soundtrack')
    checks = sync_check(audio(path),x)
    bins = np.sqrt((x.reshape(-1,SAMPLES//3)**2).mean(axis=1))
    waveform = np.rint((bins/bins.max())**.67*100).astype(int).tolist()
    info = dict(scene=scene,first=start,last=start+count-1,frames=count,
                sha256=hashlib.sha256(path.read_bytes()).hexdigest(),streams=[video,sound],
                lagSamples=[v[0] for v in checks],correlation=[v[1] for v in checks])
    return info,waveform


def shot(cut):
    end,subject = cut[:2]
    mode = 'face'
    if subject=='Both':
        mode = 'both'
    elif subject in ('Letter','Pour') or len(cut)==9:
        mode = 'insert'
    return end,subject,mode


def before_frame(take, sound, recorded, revised):
    """Find the original release within the same shot as the revised one."""
    if sound in ('BV','PF'):
        return None  # The comparison curves do not record incisor contact.
    first = take['first']
    sealed = set(take['sealed'])
    if len(sealed)!=len(take['sealed']) or any(
            not first<=i<first+len(take['aperture']) or take['aperture'][i-first]!=0 for i in sealed):
        raise ValueError('Invalid original lip contact')
    start = first
    for end,_ in take['cuts']:
        if start<=revised<end:
            track = {i:(take['aperture'][i-first]/100.,float(i in sealed)) for i in range(start,end)}
            return release(track,recorded)
        start = end
    raise ValueError('Release outside the comparison')


def review(folder):
    definitions = json.loads(subprocess.check_output(
        [ROOT/'node_modules/.bin/tsx', HERE/'rehearsal.mts','--json'],cwd=ROOT))
    if definitions.keys()!=TAKES.keys() or not PAIRS.keys() <= TAKES.keys():
        raise ValueError('The rehearsal list and reading notes differ')
    words = sorted(csv_rows('word-motion.csv'),key=lambda r:int(r['first']))
    releases = list(csv_rows('labial-releases.csv'))
    clusters = list(csv_rows('clusters.csv'))
    openings = {(r['id'],r['speaker'].title(),int(r['frame'])):round(float(r['aperture']),2)
                for r in csv_rows('speech.csv')}
    clips, checks = [], {}
    for label,(title,note) in TAKES.items():
        entry = definitions[label]
        name = 'Before-and-after' if label=='Tonight' else label
        path = folder/(name+'.mp4')
        scene,start = entry['scene'],entry['first']
        shots = [shot(cut) for cut in entry['cuts']]
        end = shots[-1][0]
        info,wave = media(path,scene,start,end-start)
        checks[name] = info
        video = info['streams'][0]
        size, framing = entry['size'], entry.get('framing')
        dimensions = (size*9//16 if framing=='portrait' else size,
                      size*9//16 if framing=='landscape' else size)
        if label in PAIRS:
            if framing:
                raise ValueError('A comparison needs two square close-ups')
            dimensions = (size*2+4,size+74)  # Two panels, divider and labels.
        if (video['width'],video['height'])!=dimensions:
            raise ValueError('Unexpected framing in '+name)
        script = [[r['role'].title(),int(r['line']),r['text'],max(start,int(r['first'])),
                   min(end-1,int(r['last']))] for r in words if r['id']==scene and
                  int(r['last'])>=start+2 and int(r['first'])<end-1]

        def view(frame):
            return next((actor,mode) for e,actor,mode in shots if frame<e)

        def visible(r,peak,at):
            return (r['id']==scene and start<=float(r[peak])<end and start<=int(r[at])<end and
                    view(int(r[at]))==(r['role'].title(),'face'))

        gaps = []
        for frame in range(start,end):
            subject,mode = view(frame)
            gaps.append(openings[scene,subject,frame] if mode=='face' else None)
        onsets = [[r['word'],r['sound'],float(r['audibleFrame']),int(r['openFrame'])]
                  for r in releases if visible(r,'audibleFrame','openFrame')]
        # The cluster report also includes vowel and fricative landmarks.
        # Use only a visible M opening for these buttons.
        onsets.extend([r['word'],'SM',float(r['last']),int(r['pose2'])] for r in clusters
                      if r['sounds']=='SM' and visible(r,'last','pose2'))
        events = [ev for ev in onsets if ev[3]>start and gaps[ev[3]-start-1]==0
                  and (gaps[ev[3]-start] or 0)>0 and not any(e==ev[3] for e,_,_ in shots)]
        if len({ev[3] for ev in events})!=len(events):
            raise ValueError('Duplicate markers in '+name)
        old = []
        if label in PAIRS:
            earlier = PAIRS[label]
            if ((scene,start,shots)!=(earlier['scene'],earlier['first'],
                    [(e,who,'face') for e,who in earlier['cuts']]) or
                    len(earlier['aperture'])!=end-start):
                raise ValueError('Changed camera cut in '+label)
            old = [value/100. for value in earlier['aperture']]
            for event in events:
                event.append(before_frame(earlier,*event[1:]))
        clips.append(dict(name=name,file=path.name,title=title,note=note.strip(),first=start,
                          width=video['width'],height=video['height'],n=end-start,scene=scene,
                          script=script,shots=shots,events=events,wave=wave,gaps=gaps,old=old))
    if not clips:
        raise ValueError('Missing rehearsals')
    return clips,checks


def comparison(prior, current):
    """Join by the actual sound cue, never by the position in a table."""
    fields = ['id','role','word','sound','audibleFrame']
    before = 'originalOpenFrame'

    def indexed(rows, column):
        result = {}
        for row in rows:
            key = tuple(row[f] for f in fields)
            if key in result:
                raise ValueError('Repeated release in '+str(key))
            result[key] = int(row[column]) if row[column] else None
        return result

    old = indexed(prior,before)
    new = indexed(current,'openFrame')
    if not old or old.keys()!=new.keys():
        raise ValueError('The comparison and the voice cues differ')
    data = io.StringIO()
    sheet = csv.writer(data,lineterminator='\n')
    sheet.writerow([*fields,before,'openFrame','originalErrorMs','revisedErrorMs'])
    for key, frame in new.items():
        if frame is None:
            raise ValueError('Missing revised opening for '+str(key))
        def error(at):
            return None if at is None else round((at-float(key[-1]))*1000/30,2)
        sheet.writerow([*key,old[key],frame,error(old[key]),error(frame)])
    return data.getvalue()


def main():
    cli = argparse.ArgumentParser(description=__doc__)
    cli.add_argument('folder',nargs='?',type=Path,default=REVIEW)
    cli.add_argument('--write',action='store_true',help='Write the player data for the supplied movies')
    cli.add_argument('--original',type=Path,metavar='CSV',
                     help='Remeasure from the labial-releases.csv for the original 46cafa68f poses')
    args = cli.parse_args()
    clips,checks = review(args.folder)
    with (args.original or REVIEW/'Timing.csv').open(encoding='utf-8') as source:
        previous = csv.DictReader(source)
        if args.original:
            previous = [dict(row,originalOpenFrame=row['openFrame']) for row in previous]
        timing = comparison(previous,csv_rows('labial-releases.csv'))
    rows = [json.dumps(clip,separators=(',',':'),ensure_ascii=False) for clip in clips]
    data = 'const takes = [\n'+',\n'.join(rows)+'\n]\n'
    manifest = json.dumps(checks,indent=2,ensure_ascii=False)+'\n'
    if args.write:
        (args.folder/'takes.js').write_text(data,encoding='utf-8')
        (args.folder/'Verification.json').write_text(manifest,encoding='utf-8')
        (args.folder/'Timing.csv').write_text(timing,encoding='utf-8')
    else:
        if (args.folder/'Timing.csv').read_text(encoding='utf-8')!=timing:
            raise ValueError('The timing comparison differs from the measured releases')
        if (args.folder/'takes.js').read_text(encoding='utf-8')!=data:
            raise ValueError('The player data differs from the measured cues')
        saved = json.loads((args.folder/'Verification.json').read_text(encoding='utf-8'))
        # ffprobe and AAC decoders can report minor differences in stream
        # duration and correlation across platforms. Check the invariant
        # fields and recompute the audio tests on this machine.
        fields = ('scene','first','last','frames','sha256')
        if saved.keys()!=checks.keys() or any(saved[k][f]!=v[f] for k,v in checks.items() for f in fields):
            raise ValueError('The movies differ from the verified copies')
    print(f'{len(clips)} takes, {sum(c["n"] for c in clips)} frames, '
          f'{sum(len(c["events"]) for c in clips)} visible lip releases')


if __name__=='__main__':
    main()
