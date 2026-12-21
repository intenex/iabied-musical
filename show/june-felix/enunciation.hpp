#pragma once
#include "performance.hpp"

namespace jf {
// Measure the shaped lips, in head space. An open smile can hide the
// next syllable as easily as a closed mouth. Check travel at the corners
// and along the lip edges before adding a second articulation.
struct LipTrack {
    float top,low,corner,center;
    explicit LipTrack(Role role,const Expression& e){
        Head face(role,e);
        center=face.mouthCenter();
        auto seam=face.lips(center);
        top=seam.top;
        low=seam.low;
        corner=face.mouthWidth();
    }
    float distance(const LipTrack& a)const{
        return sqrtf(.41f*sq(top-a.top)+.39f*sq(low-a.low)
                    +.32f*sq(corner-a.corner)+.23f*sq(center-a.center));
    }
};

// The W in "we'd be" used to finish in the silence. Its vowel was
// already closing for the B as the voice came in. Hold a small aperture
// through the low resonance of W, then let the corners lead into the
// vowel. Keep the original cheek action and the adjacent lip contacts.
inline void shapeRoundedOnsets(Take& take,Role role){
    for(const auto& g:take.glides[role]){
        float peak=g.rounded-1.14f,span=g.vowel-g.rounded;
        float stress=ss(1.12f,2.93f,span);
        int last=std::min(int(take.frames.size()),int(g.vowel)+5);
        // The V in "we've" can cover the entire vowel. Let the lower
        // lip come up toward the teeth on the E, keeping two full
        // contacts and the release intact. Don't soften the F of "if we".
        auto tuck=[&](int i)->float&{return take.frames[i].actor[role].e.tuck;};
        int end=int(roundf(g.vowel));
        if(end+2<last&&tuck(end)>.85f&&tuck(end+1)>.85f&&tuck(end+2)>.85f){
            for(int i=std::max(0,end-3);i<=end;i++){
                tuck(i)=std::min(tuck(i),.075f+.337f*ss(-2.45f,.2f,i-end));
            }
        }
        for(int i=std::max(0,int(peak)-4);i<last;i++){
            auto& p=take.frames[i].actor[role];
            if(!p.visible||!p.voice.weight)continue;
            auto& e=p.e;
            float free=(1-ss(.43f,.85f,e.close))*(1-ss(.29f,.78f,e.tuck))*
                (1-.77f*e.th)*(1-.82f*e.sibilant)*(1-.68f*p.voice.breath);
            float t=i-peak;
            float shape=ss(-3.9f,-.51f,t)*(1-ss(-.48f,3.14f+.64f*stress,t));
            float pull=free*shape;
            float need=std::max(0.f,.807f+.145f*stress-e.pucker-.69f*e.funnel);
            e.pucker+=.734f*pull*need;
            e.funnel+=.386f*pull*need;
            e.stretch*=1-.64f*pull;
            e.smile*=1-.245f*pull;
            e.jaw*=1-.62f*pull;
            e.lift*=1-.61f*pull;
            e.lower*=1-.54f*pull;
            // The second stroke can be short and quite lateral, as
            // in "we watch", or vertical, as in "what". Don't add
            // another accent to a jaw already in full swing.
            float open=free*(1-shape)*bell((t-span-.26f)/1.83f);
            float spread=open*(g.front?.287f:.146f);
            e.pucker*=1-spread;
            e.funnel*=1-.74f*spread;
            e.stretch+=.51f*spread*(1-sat(e.stretch));
            e.lift+=.113f*open;
            e.jaw+=open*(g.front?.126f:.187f)*ss(.42f,.15f,e.jaw);
            e.close*=1-.32f*open;
        }
    }
}

// Keep the sides of the opening moving through a fast change of
// direction in "we wait". Ease just the lateral channels. The vertical
// stroke and the frame of the next closure stay on the recorded beat.
inline void softenCorners(Take& take,Role role,const vector<Expression>& source){
    for(const auto& g:take.glides[role]){
        auto width=[&](int i){
            Head h(role,source[i]);
            return 2*h.mouthWidth()*h.lipOpening();
        };
        int last=std::min(int(source.size())-1,int(g.vowel)+3);
        for(int i=std::max(1,int(g.rounded)-4);i<last;i++){
            auto& p=take.frames[i].actor[role];
            if(!p.visible||!p.voice.weight)continue;
            float left=width(i)-width(i-1),right=width(i+1)-width(i);
            float abrupt=ss(3.2f,7.2f,fabsf(left-right));
            float fast=ss(7.12f,10.31f,std::max(fabsf(left),fabsf(right)));
            float w=std::max(.168f*abrupt,.245f*fast);
            auto& e=p.e;
            for(auto k:{&Expression::pucker,&Expression::funnel,&Expression::stretch})
                e.*k=source[i].*k+w*(source[i-1].*k+source[i+1].*k-2*source[i].*k);
        }
    }
}

// Keep the recording's accents and the actor's timing. The preliminary
// pass has resolved consonant contacts, gaze and the acoustic prediction.
// Work on that result, before setting either actor's head or hand motion.
inline void inflect(Take& take,Role role){
    const auto& keys=take.syllables[role];
    if(keys.empty())return;
    const int n=int(take.frames.size());
    const float rate=take.fps;
    auto pose=[&](int i)->Pose&{return take.frames[std::clamp(i,0,n-1)].actor[role];};
    vector<LipTrack> lips;
    lips.reserve(n);
    for(int i=0;i<n;i++)lips.emplace_back(role,pose(i).e);
    // The pulse controls the middle of the lip. The lateral pull starts
    // earlier. Let the lower lip recover after the tip of the tongue.
    struct Change {
        float down=0,returning=0,spread=0,round=0,pressure=0,accent=0,curve=0,unroll=0,air=0,between=0,front=0,open=0;
    };
    vector<Change> delta(n);
    const bool man=role==FELIX;
    float previous=-10;
    int previousWord=-1;
    for(const auto& k:keys){
        float a=k.from*rate,b=k.to*rate,voice=k.sound*rate;
        float span=std::clamp(b-a,1.5f,10.f);
        // A rounded lip can precede its vowel by several frames.
        // The jaw follows the voice, while the corner can start earlier.
        float strike=std::clamp(voice-.61f+.19f*span,a+.29f,std::max(a+.29f,b-.19f));
        // The jaw can prepare in a pause, especially before an isolated
        // short word. Keep its release on the voice. The corner gesture
        // can begin before the pause ends, but can't finish there.
        float pickup=std::max(0.f,k.start*rate-.63f-strike);
        if(pickup>0&&b>k.start*rate-.82f){
            strike+=pickup*ss(.2f,2.7f,pickup);
            a=std::min(strike-.21f,std::max(a,strike-2.94f));
            span=std::clamp(b-a,1.5f,10.f);
        }
        int first=std::max(0,int(floorf(std::max(k.start*rate,a-1.75f))));
        int last=std::min(n-1,int(ceilf(std::min(k.end*rate,b+1.85f))));
        if(first>last)continue;
        int l=std::max(0,first-2),r=std::min(n-1,last+2);
        float movement=0,internal=0,energy=0,best=-1e5f,winner=strike;
        for(int i=l;i<=r;i++){
            const Pose& p=pose(i);
            if(!p.visible||!p.voice.weight)continue;
            if(i>=first&&i<=last)for(int j=first;j<i;j++)if(pose(j).visible){
                float dist=lips[i].distance(lips[j]);
                movement=std::max(movement,dist);
                // The following vowel can open early. Its movement
                // doesn't give this one a shape of its own.
                float far=std::max(fabsf(i-strike),fabsf(j-strike));
                internal=std::max(internal,dist*ss(4.12f,1.62f,far));
            }
            float power=.31f*p.voice.power+.45f*pose(i+1).voice.power+.24f*pose(i+2).voice.power;
            energy=std::max(energy,power*bell((i-strike)/4.1f));
            float room=power*.51f-.131f*sq(i-strike)-2.3f*p.e.close-1.27f*p.e.tuck
                       -.65f*p.e.sibilant-.31f*p.e.th;
            if(room>best){best=room;winner=i;}
        }
        if(best< -1e4f)continue;
        float emphasis=ss(.234f,.844f,k.height);
        float quiet=ss(3.23f,.84f,std::min(movement,1.09f*internal+.148f*movement));
        float drive=(.23f+.77f*ss(.038f,.445f,energy))*
                    (1-.085f*k.weak+.055f*k.stress+.036f*tanhf(k.db*.35f));
        float shortWord=ss(6.13f,3.16f,(k.end-k.start)*rate);
        float amount=drive*(man?.223f+.824f*quiet:.058f+1.032f*quiet);
        amount+=drive*shortWord*.091f*quiet;
        float onTime=strike;
        // Only move the peak enough to clear an adjacent seal. The
        // vibratory part of the vowel must stay tied to the same word.
        strike+=std::clamp(.57f*(winner-strike),-1.32f,1.53f);
        // A quick vowel on either side of a stop may already be
        // open when the other arrives. Give the intervening consonant
        // its pressure back, especially in unstressed connecting words.
        if(previous>=0&&k.word!=previousWord){
            float gap=strike-previous;
            float overlap=ss(1.5f,3.f,gap)*ss(6.93f,4.16f,gap);
            if(overlap>0){
                float at=mix(previous,strike,.511f);
                float stop=0,shut=0;
                for(int j=int(at)-1;j<=int(at)+1;j++){
                    auto& q=pose(j);
                    stop=std::max(stop,std::max(q.voice.stop,.75f*q.voice.dental));
                    shut=std::max(shut,std::max(q.e.tuck,q.e.close));
                }
                float amount=drive*overlap*(.39f+.61f*stop)*(1-sat(shut));
                for(int j=std::max(int(at)-3,0);j<std::min(n,int(at)+5);j++)
                    delta[j].between=std::max(delta[j].between,amount*bell((j-at)/1.334f));
            }
        }
        previous=strike;
        previousWord=k.word;
        float length=1.54f+.086f*span;
        float relax=2.32f+.159f*span;
        for(int i=std::max(0,int(strike)-7);i<std::min(n,int(strike)+11);i++){
            auto& change=delta[i];
            float dt=i-strike;
            float glide=ss(-.54f,std::max(1.33f,span*.51f),dt);
            float shape=mix(k.initial,k.final,glide);
            float round=std::max(0.f,-shape);
            float open=bell(dt/length);
            float flat=bell((dt+.34f)/(length+.23f));
            float sides=flat*amount;
            float centre=open*amount;
            float after=bell((dt-relax)/1.84f);
            float before=bell((dt+2.43f)/1.64f);
            float tail=amount*(after+.68f*before);
            // Preserve the moment when the stream of air starts or stops.
            // Do this even if the main jaw accent had to move so it
            // didn't coincide with the lip against the upper teeth.
            change.air=std::max(change.air,drive*bell((i-onTime)/1.81f));
            change.down=std::max(change.down,centre*(1.02f+.221f*emphasis-.079f*round));
            change.returning=std::max(change.returning,tail);
            // A schwa needs a short release. A front vowel stretches
            // towards the cheek. A back vowel gathers the corners.
            change.spread=std::max(change.spread,sides*(1-round)*(.657f+.506f*fmaxf(shape,0)+.176f*shortWord));
            change.round=std::max(change.round,sides*round);
            change.unroll=std::max(change.unroll,tail*round);
            change.pressure=std::max(change.pressure,tail*(1-round));
            // A W can run into an R, leaving "we reward" rounded
            // throughout. Start unfolding the lip just behind the W
            // and let the front vowel interrupt the long purse.
            float unround=mix(sat(k.initial),sat(k.final),glide);
            float centreAt=i-mix(strike,onTime,.41f)-.36f;
            float back=sat(-k.initial)+sat(-k.final);
            float tongue=bell(centreAt/(1.86f+.098f*span))*drive*(1-.57f*sat(back));
            change.front=std::max(change.front,tongue*unround);
            change.open=std::max(change.open,tongue*(1-sat(back)));
            change.accent=std::max(change.accent,centre);
            change.curve=std::max(change.curve,amount*bell((dt-.71f)/2.42f));
        }
    }
    vector<Expression> before(n);
    for(int i=0;i<n;i++)before[i]=pose(i).e;
    for(int i=0;i<n;i++){
        auto& p=pose(i);
        if(!p.visible||!p.voice.weight)continue;
        auto d=delta[i];auto& e=p.e;
        float gain=e.speech*(1-.87f*p.voice.breath)*(man?1.14f:1.f);
        float welded=ss(.433f,.848f,e.close);
        // The edges of a V or M can obscure an entire vowel. Give the
        // lips room on the way in and out, retaining each full hold.
        float vent=gain*d.air*(1-ss(.68f,.898f,e.tuck))*(1-welded);
        float tooth=ss(.34f,.916f,e.tuck);
        float following=std::max(before[std::min(n-1,i+1)].tuck,before[std::min(n-1,i+2)].tuck);
        float prior=std::max(before[std::max(0,i-1)].tuck,before[std::max(0,i-2)].tuck);
        float roll=ss(.7f,.915f,std::max(prior,following));
        e.tuck*=1-.592f*sat(vent)*roll;
        float sealEase=.197f*ss(.195f,.58f,e.close);
        e.close*=1-sealEase*sat(vent);
        float free=gain*(1-welded)*(1-tooth);
        // On a three frame release between two seals the lips meet
        // again too soon for a ballistic jaw drop. Give more of the
        // shape to the corners, which can pull behind a closed lip.
        auto closed=[&](int k){return ss(.22f,.862f,before[std::clamp(k,0,n-1)].close);};
        float shortBeat=closed(i-2)*closed(i+2);
        free*=1-.656f*shortBeat;
        float edge=ss(.04f,.55f,e.tuck)*(1-ss(.74f,.903f,e.tuck));
        float rebound=vent*edge;
        e.lift+=.128f*rebound;
        e.lower+=.176f*rebound;
        e.jaw+=.067f*rebound;
        // Let the lips prepare the next vowel while the incisors
        // still have to hold the narrow channel of a full S or SH.
        float narrow=ss(.64f,.94f,e.sibilant)*ss(.65f,.975f,std::max(p.voice.hiss,p.voice.hush));
        float vowel=d.down*free*(1-.59f*narrow);
        float out=d.returning*free*(1-sat(d.accent));
        float opening=1-ss(.339f,.665f,e.jaw);
        // Modulate pressure on both sides of the vowel. Keep every
        // M/B/P seal and the F/V contact. Don't open an already open jaw.
        float relax=out*(1-.57f*e.th);
        e.jaw+=.108f*vowel*opening-.078f*relax*ss(.026f,.164f,e.jaw);
        e.lower+=.17f*vowel*opening;
        e.lift+=.133f*vowel*(1-.54f*e.th);
        e.sibilant*=1-.65f*sat(vowel);
        e.close*=1-.226f*sat(vowel);
        float draw=e.pucker+.68f*e.funnel;
        // Ease into the purse from the neighboring sounds. If the
        // lips are already projecting, take the movement out of
        // either side instead of crushing the vowel into a pinpoint.
        float gather=free*d.round*(1-.72f*e.th)*(1-ss(.47f,.98f,draw));
        float flow=free*d.unroll*(1-d.accent)*ss(.24f,.84f,draw);
        e.pucker*=1-.259f*flow;
        e.funnel*=1-.194f*flow;
        float lateral=gain*(1-.33f*welded)*(1-.42f*tooth);
        float spread=lateral*d.spread*(1-ss(.19f,.67f,e.pucker+.55f*e.funnel));
        float press=free*d.pressure*(1-d.accent);
        e.stretch+=.482f*spread+.147f*flow;
        e.pucker+=.21f*gather+.091f*press;
        e.funnel+=.134f*gather;
        float conflict=ss(.17f,.653f,draw)*ss(.026f,.86f,free);
        float bright=conflict*sat(.528f*d.front+.145f*d.open);
        e.pucker*=1-bright;
        e.funnel*=1-.793f*bright;
        e.stretch+=.34f*bright;
        e.lift+=.129f*bright;
        e.smile+=.054f*bright*(1-e.smile);
        e.smile+=.067f*spread*(1-e.smile);
        e.cheek=sat(e.cheek+.047f*d.curve*gain);
        e.pout+=.061f*press;
        e.press+=.047f*press;
        e.side+=(man?1.f:-1.f)*(.054f*spread-.033f*gather-.047f*press);
        float separate=free*d.between*ss(.085f,.272f,e.jaw);
        e.jaw-=std::min(.126f*separate,.411f*e.jaw);
        e.stretch-=.105f*separate*ss(.018f,.37f,e.stretch);
        e.pout+=.115f*separate;
        e.pucker+=.074f*separate;
        // The vowel may be strong and the *end* of the same word
        // almost frozen. Carry the sound through the lips as it
        // passes the tongue, then through the cheek as it releases.
        auto& cue=p.voice;
        float travel=0;
        for(int t=1;t<=2;t++){
            if(i-t>=0)travel=std::max(travel,lips[i].distance(lips[i-t]));
            if(i+t<n)travel=std::max(travel,lips[i].distance(lips[i+t]));
        }
        float resistance=ss(2.22f,.22f,travel);
        float room=resistance*gain*(1-.83f*sat(d.accent))*(1-welded);
        float ridge=room*cue.stop*(1-.82f*tooth);
        float tip=room*cue.lateral*(1-.82f*tooth);
        float hiss=room*cue.hiss*(1-.86f*tooth);
        float hush=room*cue.hush*(1-.84f*tooth);
        float push=room*tooth*(1-e.close);
        float slack=1-ss(.24f,.95f,draw);
        // T, D, N and L lift the tongue independently of the jaw.
        // Gather the lip corners into the stop before opening to S.
        e.jaw-=std::max(0.f,e.jaw-.059f)*(.31f*ridge+.18f*tip+.143f*hush);
        e.lift+=.109f*hiss+.058f*tip+.097f*push;
        e.lower+=.044f*hiss;
        e.pucker+=slack*(.137f*ridge+.168f*hush+.081f*push);
        e.funnel+=.086f*hush*slack;
        e.stretch+=slack*(.215f*hiss+.092f*tip);
        e.smile+=slack*(.042f*hiss-.021f*ridge)*(1-e.smile);
        e.wry+=(man?1.f:-1.f)*(.047f*tip+.027f*hiss-.031f*push);
        e.pout+=.062f*ridge+.056f*hush+.068f*push;
        e.press+=.102f*ridge+.047f*hiss+.054f*push;
        e.side+=(man?1.f:-1.f)*(.052f*tip-.039f*ridge+.035f*hiss);
        // S and Z are often held across a word boundary. Keep the
        // blade up, but compress at a neighbouring T, bare the edges of
        // the incisors in the stream of air, relax as it tails away.
        float early=0,late=0;
        for(int j=1;j<=5;j++){
            early+=pose(i-j).voice.hiss;
            late+=pose(i+j).voice.hiss;
        }
        float duration=ss(1.62f,5.35f,early+late);
        float stream=ss(.20f,.84f,cue.hiss)*duration*ss(.16f,.81f,free)
                     *(1-.82f*sat(d.down))*ss(.87f,.36f,draw);
        float tension=std::clamp((early-late)*.326f,-1.f,1.f);
        float stop=ss(.13f,.87f,cue.stop);
        float onset=stream*(.57f-.43f*tension)*(1-.59f*stop);
        float finish=stream*sat(.343f+.71f*tension+.77f*stop);
        e.smile+=.089f*onset*(1-e.smile)-.057f*finish*ss(.031f,.16f,e.smile);
        e.stretch+=.138f*onset-.127f*finish;
        e.pout+=.065f*finish;
        e.lower+=.133f*onset;
        e.press+=.071f*finish;
        e.lift+=.087f*onset-.153f*finish*ss(.023f,.219f,e.lift);
        e.sibilant*=1-.411f*finish;
        e.jaw-=.56f*finish*std::max(0.f,e.jaw-.024f);
        e.side+=(man?1.f:-1.f)*.084f*stream*tension;
        // Release air gradually over an unbroken S. Draw in the
        // lower lip at the stop, then let the lip corners move with the
        // rising and falling pressure. The teeth still meet on time.
        float longS=ss(2.72f,6.06f,early+late)*ss(.11f,.66f,cue.hiss)*free;
        float weight=longS*ss(.87f,.25f,draw)*(1-sat(d.accent));
        float travelS=weight*(tension+.38f*stop);
        e.stretch-=.258f*travelS;
        e.pucker+=.122f*travelS;
        e.smile-=.052f*travelS*(1-e.smile);
        e.pout+=.142f*travelS;
        e.lower*=1-.36f*weight*stop;
        e.lift*=1-.41f*weight*stop;
        e.jaw*=1-.36f*weight*stop;
        // A sustained F/V is a change of pressure, not a fixed
        // cutout. The jaw stays behind the teeth while the corners
        // gather, pull sideways and release on the following sound.
        float pre=0,post=0;
        for(int j=1;j<=6;j++){
            pre+=before[std::max(i-j,0)].tuck;
            post+=before[std::min(i+j,n-1)].tuck;
        }
        float held=ss(4.f,8.f,pre+post);
        float skew=std::clamp((post-pre)*.306f,-1.f,1.f)*held*push;
        e.stretch+=.139f*skew;
        e.smile+=.075f*skew*ss(-.16f,.18f,e.smile);
        e.pucker-=.084f*skew;
        e.lift+=.093f*skew;
        e.side+=(man?1.f:-1.f)*.072f*skew;
    }
    // A connector between two fast sounds can be nearly static
    // even when the vowels on either side have good separation. Where
    // the lips don't travel inside the actual recorded word, give the
    // softer tissue a little follow-through over the consonant. One
    // gesture per word, no repeating pulses on a sustained vowel.
    lips.clear();
    for(int i=0;i<n;i++)lips.emplace_back(role,pose(i).e);
    int lastWord=-1;
    for(const auto& k:keys){
        if(k.word==lastWord)continue;
        lastWord=k.word;
        float a=k.start*rate,b=k.end*rate;
        if(b-a>7.28f)continue;
        int first=std::max(0,int(floorf(a))),last=std::min(n-1,int(ceilf(b)));
        if(last-first<3){
            int middle=int(roundf(.5f*(a+b)));
            first=std::max(0,middle-2);
            last=std::min(n-1,middle+2);
        }
        float moved=0,strength=0,best=-1e6f,at=0;
        float goal=mix(a,b,.477f);
        for(int i=first;i<=last;i++){
            const auto& q=pose(i);
            if(!q.visible||!q.voice.weight)continue;
            for(int j=first;j<i;j++)moved=std::max(moved,lips[i].distance(lips[j]));
            float level=.6f*pose(i+1).voice.power+.4f*pose(i+2).voice.power;
            strength=std::max(level,strength);
            float fit=.552f*level-.133f*sq(i-goal)-q.e.close-.54f*q.e.tuck;
            if(fit>best){best=fit;at=i;}
        }
        float drive=ss(2.085f,.579f,moved)*ss(.086f,.557f,strength)*ss(7.28f,4.11f,b-a);
        if(drive<.015f)continue;
        float target=mix(goal,at,.473f);
        float back=sat(-k.initial);
        for(int i=std::max(0,int(target)-6);i<std::min(n,int(target)+8);i++){
            auto& q=pose(i);auto& e=q.e;
            if(!q.visible||!q.voice.weight)continue;
            float free=e.speech*drive*(1-ss(.54f,.862f,e.close))*(1-.842f*q.voice.breath);
            float t=i-target;
            float glide=bell((t+.868f)/1.941f)-bell((t-1.862f)/2.118f);
            float full=free*bell(t/1.75f);
            float pull=glide*free;
            float pressure=ss(.39f,.85f,e.tuck);
            float narrow=sat(e.pucker+.69f*e.funnel);
            float release=(1-pressure)*(1-.74f*e.th)*(1-.521f*e.sibilant);
            float sideways=pull*(1-2.296f*back);
            e.stretch+=sideways*(.184f+.061f*pressure);
            e.pucker-=(.095f+.035f*back)*sideways;
            e.funnel-=(.075f+.019f*back)*sideways;
            e.smile+=(.056f*sideways+.027f*full)*(1-narrow)*(1-e.smile);
            e.side+=(man?1.f:-1.f)*(.15f*pull+.061f*full);
            e.wry+=.054f*pull;
            e.pout-=.118f*pull;
            e.press+=.073f*free*bell((t-1.782f)/1.682f);
            e.lift+=.085f*full+.084f*pressure*pull;
            e.lower+=.103f*release*full;
            e.jaw+=release*(.069f*full-.051f*free*bell((t-2.319f)/1.781f))*ss(.501f,.287f,e.jaw);
        }
    }
    shapeRoundedOnsets(take,role);
    // Ease the extra pull separately from the original consonant.
    // A lip can change direction quickly. Give the mass of the chin
    // and the softer cheek a little longer to follow it.
    vector<Expression> active(n);
    for(int i=0;i<n;i++)active[i]=pose(i).e;
    for(int i=0;i<n;i++){
        auto& p=pose(i);
        if(!p.visible||!p.voice.weight)continue;
        auto& e=p.e;
        auto ease=[&](float Expression::*key,float amount){
            auto diff=[&](int j){
                int s=std::clamp(j,0,n-1);
                return active[s].*key-before[s].*key;
            };
            e.*key+=amount*(diff(i-1)+diff(i+1)-2*diff(i));
        };
        const bool seal=before[i].close>=.85f;
        const bool bite=before[i].tuck>=.899f;
        if(!seal&&!bite){
            ease(&Expression::jaw,.184f);
            ease(&Expression::lower,.133f);
            ease(&Expression::lift,.137f);
            ease(&Expression::sibilant,.094f);
            ease(&Expression::close,.111f);
            ease(&Expression::tuck,.144f);
        }
        ease(&Expression::pucker,.157f);
        ease(&Expression::funnel,.147f);
        ease(&Expression::pout,.169f);
        ease(&Expression::stretch,.192f);
        ease(&Expression::smile,.21f);
        ease(&Expression::wry,.22f);
        ease(&Expression::press,.176f);
        ease(&Expression::side,.203f);
        e.jaw=std::max(0.f,e.jaw);
        e.pucker=std::max(0.f,e.pucker);
        e.funnel=std::max(0.f,e.funnel);
        e.close=sat(e.close);
        e.tuck=sat(e.tuck);
        e.sibilant=sat(e.sibilant);
        e.smile=std::max(0.f,e.smile);
        if(e.stretch>.737f)e.stretch=.737f+.177f*tanhf((e.stretch-.737f)/.177f);
    }
    if(!take.glides[role].empty()){
        for(int i=0;i<n;i++)active[i]=pose(i).e;
        softenCorners(take,role,active);
    }
    // Two fast syllables can share almost the same jaw and gather.
    // Follow through in the direction of the existing lip movement.
    // The spread of the corners can keep developing while the lower
    // lip is busy at the incisors. Leave stops and long vowels alone.
    lips.clear();
    for(int i=0;i<n;i++)lips.emplace_back(role,pose(i).e);
    lastWord=-1;
    for(const auto& k:keys){
        if(k.word==lastWord)continue;
        lastWord=k.word;
        float a=k.start*rate,b=k.end*rate;
        if(b-a>6.7f)continue;
        int l=std::max(0,int(floorf(a))),r=std::min(n-1,int(ceilf(b)));
        if(r-l<3){
            int m=int(roundf(.5f*(a+b)));
            l=std::max(0,m-2);r=std::min(n-1,m+2);
        }
        if(l>=r)continue;
        float strength=0,extent=0;
        int ia=l,ib=l;
        for(int i=l;i<=r;i++){
            const auto& p=pose(i);
            if(!p.visible||!p.voice.weight)continue;
            strength=std::max(strength,p.voice.power);
            for(int j=l;j<i;j++)extent=std::max(extent,lips[i].distance(lips[j]));
            auto spread=[&](int j){return lips[j].corner+.33f*lips[j].center;};
            if(spread(i)<spread(ia))ia=i;
            if(spread(i)>spread(ib))ib=i;
        }
        float energy=.843f*ss(2.114f,.82f,extent)*ss(.14f,.714f,strength)*ss(6.7f,3.3f,b-a);
        if(energy<.018f)continue;
        float direction=ib>=ia?1.f:-1.f;
        if(fabsf(lips[ib].corner-lips[ia].corner)<.36f)direction=k.initial<-.4f?-1.f:1.f;
        float center=.5f*(a+b);
        float half=std::clamp((b-a)*.56f,1.31f,2.18f);
        for(int i=std::max(0,l-4);i<=std::min(n-1,r+4);i++){
            auto& p=pose(i);
            if(!p.visible||!p.voice.weight)continue;
            auto& e=p.e;
            float t=i-center;
            float flow=bell((t-half)/2.033f)-bell((t+half)/2.033f);
            // Do not add momentum to the following vowel. A quick
            // contraction at the boundary can already have enough pull.
            auto width=[&](int j){return lips[std::clamp(j,0,n-1)].corner;};
            float speed=.5f*fabsf(width(i+1)-width(i-1));
            float free=1-ss(.8f,2.68f,speed);
            float drive=direction*energy*flow*free*e.speech*(1-ss(.44f,.851f,e.close))*(1-.83f*p.voice.breath);
            e.stretch+=.198f*drive*(1-.62f*ss(.45f,.86f,e.stretch));
            e.pucker=std::max(0.f,e.pucker-.098f*drive);
            e.funnel=std::max(0.f,e.funnel-.064f*drive);
            e.smile=std::max(0.f,e.smile+.035f*drive*(1-sat(e.pucker+e.funnel)));
            e.side+=.063f*drive*(man?1.f:-1.f);
            e.pout-=.072f*drive;
        }
    }
    // Two glides in the same word can share a long, open smile even
    // though the voice has two distinct beats. In "AI", finish the
    // first glide on a high front vowel before dropping into the second.
    // A single diphthong still uses one jaw stroke.
    for(size_t j=1;j<keys.size();j++){
        const auto& one=keys[j-1];
        const auto& two=keys[j];
        if(one.word!=two.word||fabsf(one.to-two.from)>.018f)continue;
        if(one.initial<.63f||one.initial>.91f||one.final<.96f||
           two.initial<.1f||two.initial>.41f||two.final<.96f)continue;
        float a=one.from*rate,b=two.to*rate;
        if(b-a<6.6f)continue;
        float duration=std::min(one.to-one.from,two.to-two.from)*rate;
        float at=two.from*rate-std::clamp(.135f*duration,.52f,1.25f);
        int pivot=std::clamp(int(roundf(at)),0,n-1);
        auto opening=[&](int i){
            const auto& f=lips[std::clamp(i,0,n-1)];
            return f.top-f.low;
        };
        int radius=std::clamp(int(roundf(.52f*duration)),2,4);
        float height=std::min(opening(pivot-radius),opening(pivot+radius));
        float relief=height-opening(pivot);
        float effort=ss(8.12f,11.39f,height)*sat((4.57f-relief)*.254f);
        if(effort<=0)continue;
        for(int i=std::max(int(floorf(a)),0);i<=std::min(n-1,int(ceilf(b)));i++){
            auto& p=pose(i);
            if(!p.visible||!p.voice.weight)continue;
            auto& e=p.e;
            float width=std::clamp(duration*.395f,1.53f,3.34f);
            float phase=(i-at)/width;
            float arc=ss(1.86f,0.f,fabsf(phase));
            float keep=1-ss(.095f,.54f,std::max(e.close,e.tuck));
            float strength=effort*keep*e.speech*ss(5.82f,10.1f,opening(i));
            float lift=strength*arc;
            e.jaw-=std::min(.255f*lift,std::max(0.f,e.jaw-.10f));
            e.lower-=.244f*lift;
            e.lift-=.071f*lift;
            e.stretch+=.268f*lift*(1-.65f*sat(e.stretch));
            e.smile+=.042f*lift*(1-sat(e.smile));
            e.tongue+=.096f*lift*(1-sat(e.tongue));
            e.side+=(man?1.f:-1.f)*.058f*lift;
        }
        // In “surveys of AI” the preceding V shortens the opening for
        // A. On a wide smile the lower lip can still be almost flat at
        // the end of that glide, even at maximum jaw effort. Read the
        // fitted seam again. Keep the tongue high for the join and let
        // the lip finish the stroke independently of the jaw.
        auto gap=[&](int i){
            LipTrack f(role,pose(i).e);
            return f.top-f.low;
        };
        float crest=std::min(gap(pivot-radius),gap(pivot+radius));
        float finish=effort*ss(7.6f,10.56f,crest)*ss(2.24f,.47f,crest-gap(pivot));
        for(int i=std::max(0,pivot-2);finish>0&&i<=std::min(pivot+2,n-1);i++){
            auto& e=pose(i).e;
            float u=finish*e.speech*bell((i-at)*.789f)*(1-ss(.10f,.46f,std::max(e.close,e.tuck)));
            e.lower-=.214f*u;
            e.jaw-=.056f*u;
            e.tongue+=.069f*u*(1-sat(e.tongue));
        }
    }
    if(role==JUNE||role==FELIX){
        // Between two stops the chin can barely move. Unroll the lower
        // lip instead. Measure the *result* after both pressure curves,
        // particularly the L in "people building". Without this the
        // little opening can be lost entirely at phone size.
        int lastSeal=-1;
        for(int i=0;i<n;i++){
            auto& p=pose(i);
            if(!p.visible||!p.voice.weight){lastSeal=-1;continue;}
            if(p.e.close<.85f)continue;
            int a=lastSeal;
            lastSeal=i;
            if(a<0||i-a<3||i-a>5)continue;
            float peak=0,power=0,block=0,stress=0;
            for(int j=a+1;j<i;j++){
                auto& q=pose(j);
                LipTrack lips(role,q.e);
                peak=std::max(peak,lips.top-lips.low);
                power=std::max(power,q.voice.power);
                stress=std::max(stress,q.voice.stress);
                block=std::max({block,q.e.tuck,q.voice.breath,q.e.sibilant});
            }
            // The stressed first vowel of “Maybe” gets a fuller arc
            // than a passing L. Never push through a hiss or a breath.
            float free=ss(.27f,.76f,power)*(1-ss(.26f,.78f,block));
            float open=ss(3.86f,1.25f,peak);
            for(int j=a+1;j<i&&free>0;j++){
                auto& e=pose(j).e;
                float arc=open*sinf(pi*(j-a)/(i-a));
                // Ease both sides of a single-frame peak before the
                // speed limiter trims the crest of the stressed vowel.
                if(i-a==4&&j!=a+2){
                    LipTrack lips(role,e);
                    float need=.657f*std::min(peak,6.f)-(lips.top-lips.low);
                    arc=std::max(arc,.79f*stress*ss(.15f,1.67f,need));
                }
                float u=free*arc;
                e.close*=1-.31f*u;
                e.lower+=.148f*u;
                e.lift+=.077f*u;
                e.jaw+=.031f*u;
            }
        }
    }
    // Sliding a full pressure curve across another can make the lip
    // jump between two perfectly smooth control curves. Measure the
    // actual opening. Round off only the abrupt changes in speed,
    // easing adjacent vowel frames if the turn is a tooth or lip stop.
    vector<float> gaps(n),ease(n);
    auto measure=[&](int i){
        const auto& e=pose(i).e;
        Head h(role,e);
        auto seam=h.lips(h.mouthCenter());
        return seam.top-seam.low;
    };
    for(int i=0;i<n;i++)if(pose(i).visible&&pose(i).voice.weight)gaps[i]=measure(i);
    for(int step=0;step<3;step++){
        std::fill(ease.begin(),ease.end(),0.f);
        for(int i=1;i<n-1;i++){
            auto& p=pose(i);
            if(!p.visible||!p.voice.weight||!pose(i-1).voice.weight||!pose(i+1).voice.weight)continue;
            float left=gaps[i]-gaps[i-1],right=gaps[i]-gaps[i+1];
            float reversal=left+right;
            float high=std::max(left,right);
            float turn=std::max(0.f,reversal-4.17f);
            float speed=std::max(0.f,high-4.94f);
            ease[i]=std::max(ease[i],std::max(.41f*turn,.76f*speed));
            if(reversal< -4.17f){
                for(int j:{i-1,i+1}){
                    float w=sat((gaps[j]-gaps[i]-1)*.46f);
                    ease[j]=std::max(ease[j],w*(-4.17f-reversal)*.47f);
                }
            }
        }
        for(int i=0;i<n;i++)if(ease[i]>.027f){
            auto& p=pose(i);
            auto& e=p.e;
            if(!p.visible||!p.voice.weight||e.close>=.85f||e.tuck>=.896f)continue;
            float amount=ease[i];
            float force=1.f-.63f*sat(e.tuck)-.54f*sat(e.close);
            float travel=std::min(.107f,amount/(18.7f*std::max(.35f,force)));
            e.jaw-=std::min(travel,std::max(0.f,e.jaw-.017f));
            e.lower-=std::min(.29f*travel,std::max(0.f,e.lower));
            gaps[i]=measure(i);
        }
    }
}
} // namespace jf
