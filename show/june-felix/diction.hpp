#pragma once
#include "performance.hpp"
#include "enunciation.hpp"
#include "breath.hpp"

namespace jf {
// Stage the syllable on three overlapping movements. The jaw carries
// stress, the lips take the consonant, and the corners and cheeks carry
// the thought through both. Controls are resolved on the complete take,
// before a camera samples motion blur or a hand comes to rest on a chin.
// A P the lip keys leave open: the lips meet for these two frames, where the jaw dips before the burst.
struct Seal {const char* id;Role who;int frame;const char* word;};
constexpr Seal SEALS[]{
    {"03",FELIX,89,"program"},{"12",FELIX,546,"planet"},{"16",FELIX,459,"product"},{"18",JUNE,652,"perfect"},
};
inline void speak(Take& take){
    const int count=int(take.frames.size());
    for(auto& s:SEALS)if(take.id==s.id)for(int i=s.frame;i<=s.frame+1&&i<count;i++){
        auto& e=take.frames[i].actor[s.who].e;
        e.close=1;e.jaw*=.35f;e.lower*=.3f;e.lift*=.4f;
    }
    for(int role=0;role<4;role++){
        auto pose=[&](int i)->Pose&{return take.frames[std::clamp(i,0,count-1)].actor[role];};
        if(std::none_of(take.frames.begin(),take.frames.end(),[&](const Action& a){
            return a.actor[role].voice.weight>0;
        }))continue;
        // Between two voiced peaks a short interruption in the airflow
        // can be audible even with no visible lip closure (e.g. the G in
        // "again"). Find the trough on the isolated stem. Exclude trailing
        // silence and breaths. Anticipate and soften the jaw rebound.
        vector<float> dip(count);
        for(int i=0;i<count;i++)if(pose(i).voice.weight>0){
            auto power=[&](int j){
                return .61f*pose(j).voice.power+.195f*(pose(j-1).voice.power+pose(j+1).voice.power);
            };
            float left=0,right=0;
            for(int d=2;d<=6;d++){
                left=fmaxf(left,power(i-d));
                right=fmaxf(right,power(i+d));
            }
            float shoulders=std::min(left,right);
            dip[i]=ss(.056f,.331f,shoulders-power(i))*ss(.34f,.68f,shoulders);
        }
        vector<Expression> target(count);
        vector<float> weld(count),bite(count),active(count);
        const bool june=role==JUNE;
        const bool leads=june||role==FELIX;
        const int anticipation=leads?1:2;
        auto index=[&](int i){return std::clamp(i,0,count-1);};
        for(int i=0;i<count;i++){
            auto& p=pose(i);
            auto& e=p.e;
            auto& s=target[i]=e;
            if(!p.visible)continue;
            // The lip key can precede the audible word. Carry its lead-in
            // and recovery through the full span of the smoothing kernel.
            for(int k=-8;k<=8;k++){
                auto& other=pose(i+k);
                if(other.visible)active[i]=std::max(active[i],other.voice.weight);
            }
            if(!active[i])continue;
            // Acoustic prediction anticipates the recorded voice a little
            // more than the acting track. Set it back one frame, leaving
            // the tongue and the onset of bilabials on their phonetic keys.
            const Voice& a=pose(i-1).voice;
            float gain=p.voice.weight>0?p.voice.gain:1.f;
            // The fitted power sample is already centred half a frame into
            // its exposure. Lead with the corners, then carry the jaw
            // across the voiced part of the syllable. The older two-frame
            // lookahead also put the jaw rebound inside the previous word.
            const int pulseFrame=i+anticipation;
            float power=.25f*pose(pulseFrame-1).voice.power+.5f*pose(pulseFrame).voice.power
                       +.25f*pose(pulseFrame+1).voice.power;
            float lip=ss(.041f,.514f,a.lower);
            float lift=ss(.032f,.289f,a.upper);
            float round=ss(.026f,.224f,a.purse+.61f*a.round);
            float spread=ss(.021f,.176f,a.spread);
            float effort=ss(.006f,.104f,a.close);
            float pulse=sat(std::max(1.59f*e.jaw,power));
            float acoustic=fmaxf(0,a.jaw-.014f-.32f*fmaxf(0,a.close-.013f));
            float jaw=.756f*tanhf(6.75f*acoustic)*gain;
            float vowel=std::max(e.pucker,.85f*e.funnel);
            float intent=sat(.67f*vowel+.58f*round);
            // Do not add the lift of a broad smile, a full vowel and
            // released corners to the same aperture on a single frame.
            float pressed=sat(e.close);
            float breath=ss(.12f,.53f,e.smile)*ss(.34f,.68f,e.jaw)*(1-power);
            float voiced=sat(.63f*lip+.56f*lift+power);
            s.jaw=mix(e.jaw,jaw,p.voice.weight*(.52f-.28f*breath))*(.772f+.153f*power+.067f*lip);
            s.jaw+=.041f*power*(1-effort)*gain;
            s.jaw*=1-.36f*pressed-.17f*e.tuck;
            s.funnel=sat(.624f*e.funnel+.176f*round+.061f*s.jaw*round);
            s.pucker=sat(.537f*e.pucker+.256f*round+.039f*e.funnel);
            s.lift=(.638f*e.lift+.155f*lift+.03f*spread)*(1-.49f*pressed);
            s.lower=(.625f*e.lower+.143f*lip*lip)*(1-.61f*pressed);
            s.stretch=(.69f*e.stretch+.129f*spread)*(1-.42f*intent);
            s.press=sat(.85f*e.press+.128f*effort+.083f*pressed);
            s.tuck=sat(e.tuck);
            s.th=sat(e.th);
            s.tongue=sat(e.tongue);
            // The two corners do not engage together. Keep laterality
            // small even when a wide vowel follows a pursed consonant.
            float slide=(june?-1.f:1.f)*(.053f*lip-.087f*spread+.026f*round);
            s.side=e.side+slide*(1-pressed)+.061f*tanhf(269.f*a.side);
            float fold=ss(.007f,.037f,a.roll);
            s.press+=.049f*fold;
            s.pout+=.047f*fold;
            float accent=(spread-.49f*round)*(.55f+.45f*power);
            s.wry=e.wry+(june?-.054f:.044f)*accent*(1-.78f*pressed);
            s.smile=e.smile*(1-.165f*intent-.097f*s.jaw)+.026f*spread*voiced;
            s.pout+=.064f*effort*(1-.58f*pressed);
            s.cheek=sat(e.cheek+.046f*spread+.024f*pulse-.025f*intent);
            // Local pressure on a consonant can anticipate the vowel.
            // Let the vowels carry stress while the tongue has its own
            // path to the ridge, the incisors or the floor of the mouth.
            const auto& cue=p.voice;
            float stressed=cue.stress*(1-pressed);
            s.jaw*=1+.065f*stressed-.043f*(1-stressed);
            s.lower+=.039f*stressed*ss(.058f,.183f,acoustic);
            s.stretch+=.083f*cue.hiss;
            s.cheek+=.024f*cue.hiss;
            s.funnel*=1-.28f*cue.hush;
            s.pucker*=1-.127f*cue.hush;
            float blade=std::max(.474f*cue.stop,.764f*cue.lateral);
            s.tongue=std::max(s.tongue,blade*(1-.74f*cue.dental));
            s.th=std::max(s.th,.741f*cue.dental);
            // Leave the breath audible between words. On a shaky
            // laugh the corners remain lifted when the jaw rebounds.
            if(cue.breath>0){
                float breath=ss(.027f,.136f,acoustic);
                float swell=cue.breath*(1-pressed);
                float air=.041f+.36f*breath+.099f*power;
                s.jaw=mix(s.jaw,air*gain,.72f*swell);
                s.lift+=.064f*breath*swell;
                s.smile*=1-swell*(.238f-.186f*power+.138f*cue.hiss);
                s.cheek+=.058f*power*swell;
                s.wry+=(june?1.f:-1.f)*.122f*(breath-.44f)*swell;
            }
            if(e.close>=.85f)weld[i]=1;
            if(e.tuck>.68f)bite[i]=1;
        }
        // In “something” the tongue is already rising behind the M.
        // The pressure of the seal normally damps that motion twice,
        // here and in the mouth mesh. Keep it at the teeth as the air
        // comes through. Follow the dental cue's own centre of mass.
        vector<float> dentalRelease(count);
        if(leads)for(int i=2;i<count;i++){
            if(weld[i]||!weld[i-1]||!weld[i-2])continue;
            float peak=0,sum=0,moment=0;
            for(int k=-1;k<=2;k++){
                float d=pose(i+k).voice.dental;
                peak=std::max(peak,d);
                sum+=sq(d);
                moment+=k*sq(d);
            }
            if(peak<=.39f||pose(i-2).voice.dental>peak)continue;
            float at=std::clamp(.38f+.78f*moment/sum,.37f,1.94f);
            for(int k=0;k<4&&i+k<count&&!weld[i+k];k++)
                dentalRelease[i+k]=ss(.39f,.91f,peak)*bell((k-at)*.78f);
        }
        for(int i=0;i<count;i++){
            auto& p=pose(i);
            if(!p.visible||!active[i])continue;
            auto& e=p.e;
            const float w=active[i];
            e.speech=w;
            // Local symmetric kernels leave the date of a stress unchanged.
            // Drive corners a little earlier than the jaw. Let the cheek
            // settle a little later. Never borrow a pose from offstage.
            auto smooth=[&](float Expression::*key,float sigma,float lead=0.f){
                float sum=0,total=0;
                for(int k=-5;k<=5;k++){
                    int n=index(i+k);
                    if(!pose(n).visible)continue;
                    float a=expf(-.5f*sq((k-lead)/sigma));
                    sum+=target[n].*key*a;
                    total+=a;
                }
                e.*key=mix(e.*key,sum/total,w);
            };
            smooth(&Expression::jaw,june?1.228f:1.253f,leads?-.59f:-.20f);
            smooth(&Expression::pucker,1.839f,.317f);
            smooth(&Expression::funnel,1.657f,.294f);
            smooth(&Expression::lift,1.043f,.093f);
            smooth(&Expression::lower,1.024f,-.18f);
            smooth(&Expression::stretch,1.369f,.28f);
            smooth(&Expression::side,1.65f);
            smooth(&Expression::smile,1.716f,-.21f);
            smooth(&Expression::wry,1.57f,-.41f);
            smooth(&Expression::frown,1.525f);
            smooth(&Expression::pout,1.016f);
            smooth(&Expression::cheek,1.865f,-.79f);
            smooth(&Expression::tongue,.887f,.12f);
            smooth(&Expression::th,.781f);
            smooth(&Expression::press,.926f);
            smooth(&Expression::tuck,1.04f);
            // Let the moving jaw reach a small gap before the seal and
            // start the release while the lips are still together. Force
            // exact contact on every keyed M/B/P, including in a smile.
            float near=0,compression=0;
            float effort[2]={},strain[2]={};
            for(int k=-4;k<=4;k++){
                const int n=index(i+k);
                if(weld[n]){
                    constexpr float approach[]={1,.581f,.427f,.307f,.181f};
                    strain[k>0]=std::max(strain[k>0],approach[std::abs(k)]);
                    compression=std::max(compression,expf(-.5f*sq((k-.30f)/1.65f)));
                }
                if(bite[n])effort[k>0]=std::max(effort[k>0],expf(-.5f*sq(k/1.42f)));
            }
            // A quick vowel between two labials has less room. Join
            // the two pressure curves smoothly across that vowel.
            auto overlap=[](float a,float b,float amount){
                return std::max(a,b)+amount*std::min(a,b)*(1-std::max(a,b));
            };
            near=overlap(strain[0],strain[1],.362f);
            // A quick vowel can have just two frames between the two
            // seals. Both pressure curves reach across the entire gap.
            // Ease the pressure without clipping either contact. The
            // stressed E in “remember” needs more room than the second
            // syllable in “problem”. Start closing on the second frame.
            if(!weld[i]&&i>0&&i+1<count){
                bool opening=weld[i-1]&&!weld[i+1]&&i+2<count&&weld[i+2];
                bool closing=weld[i+1]&&!weld[i-1]&&i>=2&&weld[i-2];
                if(opening||closing){
                    const auto& other=pose(i+(opening?1:-1)).voice;
                    float stress=ss(.1f,.85f,std::max(p.voice.stress,other.stress));
                    near=std::min(near,.529f-.143f*stress+(opening?-.012f:.012f));
                }
            }
            // The tongue makes the T in “have to be” and the N in
            // “if nobody”. Release the lower lip from the teeth for
            // the vowel before the B. Use the tongue cue to distinguish
            // these from a direct transition from F or V to closed lips.
            for(int d=1;d<=3&&i+d<count;d++){
                int end=i+d,from=end-3;
                if(from<0||weld[from]||!weld[end]||weld[end-1]||weld[end-2]||
                    !bite[from]||bite[from+1]||bite[from+2])continue;
                float stop=ss(.33f,.62f,std::min(pose(from).voice.stop,pose(from+1).voice.stop));
                constexpr float timing[]={0,.507f,1.f,.358f};
                // The S in “of special” keeps a smaller channel
                // between the V and P, right up to the seal.
                float hiss=ss(.36f,.87f,pose(from+2).voice.hiss);
                float air=std::max(stop,.284f*hiss)*timing[d];
                near*=1-.632f*air;
                e.jaw+=.096f*air*w;
                e.lift+=.091f*air*w;
                e.lower+=.128f*air*w;
                break;
            }
            float fricative=overlap(effort[0],effort[1],.592f);
            float touch=weld[i]?1.f:std::max(near,.528f*target[i].close);
            e.close=mix(e.close,touch,w);
            if(weld[i])e.close=std::max(e.close,.96f);
            e.tuck=std::max(e.tuck,.924f*fricative*w);
            e.jaw-=w*std::max(.648f*compression,.469f*fricative)*fmaxf(0,e.jaw-.073f);
            float tooth=1-.25f*fricative*w;
            e.pucker*=tooth;
            e.funnel*=tooth;
            e.stretch*=tooth;
            e.lower*=tooth;
            e.th*=1-.822f*std::max(touch,fricative)*w;
            const auto& cue=p.voice;
            // S and Z leave a narrow channel between the incisors.
            // CH and SH round the lips in front of a similar bite.
            // Fast stops carry less force into an adjacent vowel.
            auto constrict=[&](int j){
                const auto& v=pose(j).voice;
                return std::max(v.hiss,.862f*v.hush);
            };
            float teeth=.218f*constrict(i-1)+.561f*constrict(i)+.221f*constrict(i+1);
            teeth=sat(teeth*(1.227f-.215f*teeth));
            float narrow=std::max(teeth,.51f*cue.stop);
            float strength=w*(1-.69f*std::max(touch,fricative));
            float jawCue=.536f*narrow+.214f*std::max(cue.dental,cue.lateral);
            e.jaw-=strength*jawCue*fmaxf(0,e.jaw-.034f);
            e.sibilant=strength*teeth*(1-.14f*cue.dental);
            e.press+=strength*(.048f*cue.stop+.127f*teeth);
            e.lift+=strength*(.033f*cue.hiss+.052f*cue.hush);
            e.th*=1-.66f*teeth*strength;
            int at=i+anticipation;
            float beat=.068f*dip[index(at-2)]+.244f*dip[index(at-1)]+.376f*dip[index(at)]
                       +.244f*dip[index(at+1)]+.068f*dip[index(at+2)];
            float release=beat*strength*(1-teeth)*(1-cue.breath)*(1-.61f*cue.stop);
            float dental=cue.dental*strength*(1-teeth);
            e.jaw-=fmaxf(0,e.jaw-.058f)*(.263f*release+.207f*dental);
            e.lower*=1-.210f*release;
            // Raise the blade in a dental without parting the lips
            // further. Ease down into the vowel while the tip retreats.
            e.th+=.868f*e.th*(1-e.th)*strength*(1-teeth);
            e.tongue+=.433f*e.tongue*(1-e.tongue)*strength*(1-teeth);
            float tip=dentalRelease[i]*w*(1-ss(.28f,.88f,teeth))*(1-fricative);
            e.th=std::max(e.th,.946f*tip);
            e.tongue=std::max(e.tongue,.363f*tip);
            e.close*=1-.564f*tip;
            // Leave space in front of the incisor for the tongue even
            // when the next vowel has started to pull the corners in.
            float blade=e.th*strength;
            e.pucker*=1-.374f*blade;
            e.funnel*=1-.297f*blade;
            // If TH overlaps a W, let the displaced rounding finish
            // just after the tip leaves the incisors. Spread the return
            // across the next few frames to avoid a one-frame pucker.
            float trail=0;
            for(int j=1;j<=7;j++){
                float round=ss(.243f,.693f,target[index(i-j)].pucker);
                float tooth=ss(.158f,.653f,pose(i-j).voice.dental);
                trail=std::max(trail,round*tooth*bell((j-3.83f)*.379f));
            }
            float coast=trail*strength*(1-e.th)*(1-teeth);
            e.pucker+=.174f*coast*(1-.58f*e.pucker);
            e.funnel+=.063f*coast;
        }
        if(leads)breathe(take,Role(role));
        inflect(take,Role(role));
    }
}
} // namespace jf
