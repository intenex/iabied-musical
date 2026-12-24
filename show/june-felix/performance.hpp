#pragma once
#include "face.hpp"
#include <cstring>
#include <fstream>

namespace jf {
enum Joint {HIPS,SPINE,CHEST,NECK,HEAD,CLAV_L,UPPER_L,ELBOW_L,WRIST_L,
            CLAV_R,UPPER_R,ELBOW_R,WRIST_R,THIGH_L,KNEE_L,FOOT_L,THIGH_R,KNEE_R,FOOT_R,JOINTS};
enum Item {LETTER,BOX,TUMBLER,PHONE,SANDWICH,CARTON,SPOON,KETTLE,MUG,MUG2,LAPTOP,PLATE,COUNT};
enum ShotKind {ESTABLISH,WIDE,TWO,SINGLE,CLOSE,OVER,INSERT};

// Keep the switch mesh, the contact solve and the editable set on the same hinge.
inline Frame wallSwitch(float lamp){
    return Frame{{-2072,1110,-119}}.turn(Y,pi*.5f).turn(X,.224f*(1-2*lamp));
}

// Both the prop mesh and the finger solver use this curved sheet.
// The printed face points along the sheet's positive local Z.
inline float pageSurface(float x,float y,float curl){
    float u=x/105.f,v=y/297.f;
    return 1.58f*sq(u)-.5f+2*sq(v-.45f)*sinf(.02f*x)
           +curl*sq(ss(.193f,1,v))*(.45f+.55f*sq(u));
}
struct Voice {
    float weight=0,gain=1;
    float jaw=0,close=0,purse=0,round=0,upper=0,lower=0,spread=0,roll=0,side=0,power=0;
    float hiss=0,hush=0,stop=0,lateral=0,dental=0,stress=0,breath=0;
};
struct Pose {
    Voice voice;
    float stride=0;
    float anchor[2]{}; // Grip pressure on a rigid handle, left and right.
    float hang[2]{};   // hang.hpp: 1 = this arm simply hangs, so the drawn arm takes its own length and the hand goes where that leaves it
    float step[2]{-1,-1}; // How far a shoe is off the floor where gait.hpp places it, mm; -1 = the recorded step.
    float indexSupport=0; // World height under the left index on the laptop.
    bool visible=false;
    Frame bone[JOINTS];
    Q finger[2][5][4]{};
    Expression e;
    float lagX=0,lagY=0;
    V tail[2]{},panel[2]{},tissue{};
    V fixation{};
    P dart{};
    float convergence=.7f,pupil=.558f,moisture=0;
    V lookAt{};
    float deliberate=0;
    V fringe{},knot{};
    V seat{}; // chair X, Z and yaw, assigned during rehearsal
    Frame skull(Role id)const{
        auto b=bone[HEAD];
        float k=id==ADA?.76f:id==OKAFOR?1.09f:id==FELIX?1.055f:1;
        // Settle the cranium down onto the neck joint. Keep the eyes,
        // camera focus, attached hair and facial targets in the same frame.
        float rise=id==FELIX?80.86f:id==JUNE?84.77f:111.f;
        float reach=id==FELIX?53.41f:id==JUNE?52.82f:32.f;
        b.o=b.at(V{0,rise,reach}*k);
        float size=id==ADA?1.04f:id==JUNE?1.22f:1.26f;
        b.x*=size;b.y*=size;b.z*=size;
        return b;
    }
};
inline Frame entranceHinge(float open){
    return Frame{{2280,0,-1150}}.turn(Y,-pi*.5f-1.75f*open);
}
inline Frame outsideLever(float open){
    return entranceHinge(open).offset({737,917,-139});
}
inline Frame freezerHinge(float u){
    return Frame{{2265,0,-1689}}.turn(Y,.965f*u);
}
struct Object {bool visible=false;Frame model;};
struct Shot {
    ShotKind kind;
    float start,end;
    int lead,other,item;
    float push;
};
struct Action {
    float time,clock,lamp,blackout,door,window,freezer,ice,screen,phone,kettle;
    Shot shot;
    V slosh{};
    float pouring=-1,scoop=0,curl=0,bitten=1,squeeze=0,velvet=0;
    bool verso=false;
    float handset=0,tap=0;
    float turnPage=-1; // time along the turnover in The Race
    float lid()const{return pouring<0?0:ss(1.97f,1.632f,pouring);}
    float teaLevel()const{return pouring<0?76:52+24*ss(-.258f,1.471f,pouring);}
    V chair[2];
    Pose actor[4];
    Object prop[COUNT];
    V eyes(Role who)const{return actor[who].skull(who).at({0,0,66});}
    V mark(Role who)const{return actor[who].skull(who).at({0,-9,0});}
};

struct Row {
    const float *ptr,*end;
    float get(){
        if(ptr>=end||!std::isfinite(*ptr))throw std::runtime_error("Malformed motion sample");
        return *ptr++;
    }
    int integer(int lo,int hi){
        float v=get();
        if(v<lo||v>hi||floorf(v)!=v)throw std::runtime_error("Invalid pose index");
        return int(v);
    }
    V xyz(){return {get(),get(),get()};}
    Frame basis(){return {xyz(),xyz(),xyz(),xyz()};}
    Action decode(bool spoken){
        Action a{};
        a.time=get();a.clock=get();a.lamp=get();a.blackout=get();
        a.door=get();a.window=get();a.freezer=get();a.ice=get();a.screen=get();a.phone=get();a.kettle=get();
        a.shot={ShotKind(integer(0,6)),get(),get(),integer(-1,3),integer(-1,3),integer(-1,COUNT-1),get()};
        for(auto &seat:a.chair)seat=xyz();
        for(Pose &p:a.actor){
            if(!(p.visible=integer(0,1)))continue;
            for(auto &b:p.bone)b=basis();
            for(auto &hand:p.finger)for(auto &digit:hand)for(auto &j:digit)j=Q{get(),get(),get(),get()};
            float channels[27];
            for(float& v:channels)v=get();
            static_assert(offsetof(Expression,speech)==sizeof(channels));
            memcpy(&p.e,channels,sizeof(channels));
            p.fixation=xyz();
            p.dart={get(),get()};
        }
        for(auto &item:a.prop)if((item.visible=integer(0,1)))item.model=basis();
        if(spoken){
            for(int count=integer(0,4);count>0;count--){
                auto& voice=a.actor[integer(0,3)].voice;
                if(voice.weight>0)throw std::runtime_error("Duplicate speaker");
                voice={get(),get(),get(),get(),get(),get(),get(),get(),get(),get(),get(),get(),
                       get(),get(),get(),get(),get(),get(),get()};
                if(voice.weight<=0||voice.weight>1||voice.gain>1.5f||voice.gain<=0)
                    throw std::runtime_error("Invalid speech weight");
            }
        }
        if(ptr!=end)throw std::runtime_error("Motion schema mismatch");
        return a;
    }
};
// Times use seconds in the uncut performance. A glide has two
// corner targets but only one vowel nucleus and one mandibular stroke.
struct Syllable {
    int word;
    float start,end,from,to,sound,initial,final,height,stress,weak,db;
};
struct RoundedOnset {float rounded,vowel;bool front;}; // acoustic frames
struct Take {
    vector<Syllable> syllables[4];
    vector<RoundedOnset> glides[4];
    string id;
    vector<Action> frames;
    vector<float> chairClock[2]; // chairs.hpp: frames between the recorded body and this one, June and Felix
    float duration;
    int fps;
    static string prefix(const string& name){
        // The silent curtain call has its own shot list and audit.
        // JF_POSES: another folder of poses, baked beside the current ones (motion.mts).
        const char* other=getenv("JF_POSES");
        return string(other?other:"out/june-felix/poses")+(name=="20"?"/curtain/book-":"/book-")+name;
    }
    explicit Take(string name):id(name){
        std::ifstream file(prefix(name)+".pose",std::ios::binary|std::ios::ate);
        if(!file)throw std::runtime_error("Missing book-"+name+" pose file. Run motion.mts first.");
        auto bytes=file.tellg();
        if(bytes<20||bytes>256*1024*1024||bytes%4)throw std::runtime_error("Invalid pose file size");
        vector<float> data(bytes/4);
        file.seekg(0);file.read(reinterpret_cast<char*>(data.data()),bytes);
        if(!file)throw std::runtime_error("Truncated motion cache");
        Row r{data.data(),data.data()+data.size()};
        if(r.get()!=1246)throw std::runtime_error("Unknown motion version");
        int version=r.integer(2,5);
        bool spoken=version>=3;
        int count=r.integer(1,50000);
        fps=r.integer(1,240);duration=r.get();
        frames.reserve(count);
        for(int i=0;i<count;i++){
            int n=r.integer(1,4096);
            if(n>r.end-r.ptr)throw std::runtime_error("Truncated pose");
            Row sample{r.ptr,r.ptr+n};
            frames.push_back(sample.decode(spoken));r.ptr+=n;
            frames.back().time=float(i)/fps;
        }
        if(version>=4){
            for(int count=r.integer(0,100000);count>0;--count){
                auto& track=syllables[r.integer(0,3)];
                Syllable s{r.integer(0,100000),r.get(),r.get(),r.get(),r.get(),r.get(),
                           r.get(),r.get(),r.get(),r.get(),r.get(),r.get()};
                if(s.from<-.5f||s.to<s.from||s.to>duration+.5f||s.end<s.start||
                   fabsf(s.initial)>1||fabsf(s.final)>1||s.height<0||s.height>3)
                    throw std::runtime_error("Invalid syllable timing or shape");
                track.push_back(s);
            }
        }
        if(version>=5){
            for(int left=r.integer(0,100000);left>0;--left){
                auto& track=glides[r.integer(0,3)];
                RoundedOnset g{r.get(),r.get(),bool(r.integer(0,1))};
                if(g.rounded<0||g.vowel<=g.rounded||g.vowel>count||g.vowel-g.rounded>6)
                    throw std::runtime_error("Invalid W timing");
                track.push_back(g);
            }
        }
        if(r.ptr!=r.end)throw std::runtime_error("Trailing motion data");
        settle();
    }
    const Action& at(int i)const{return frames[std::clamp(i,0,int(frames.size())-1)];}
    const Action& sec(float time)const{return at(int(roundf(time*fps)));}
    void settle(){
        // Resample the animator's controls for this face. The jaw has more
        // inertia than the lips. Never smooth a plosive out of existence.
        const auto raw=frames;
        for(int role=0;role<4;role++){
            for(int i=0;i<int(frames.size());i++){
                Pose& a=frames[i].actor[role];
                if(!a.visible)continue;
                auto other=[&](int k)->const Pose&{
                    auto& p=raw[std::clamp(i+k,0,int(frames.size())-1)].actor[role];
                    return p.visible?p:raw[i].actor[role];
                };
                auto mean=[&](float Expression::*ctrl,float t){
                    return mix(other(0).e.*ctrl,.5f*(other(-1).e.*ctrl+other(1).e.*ctrl),t);
                };
                auto& e=a.e;
                e.jaw=mean(&Expression::jaw,.36f)*.9f;
                e.gazeX=mean(&Expression::gazeX,.31f);e.gazeY=mean(&Expression::gazeY,.34f);
                e.smile=sat(mean(&Expression::smile,.28f)*1.13f);
                e.wry=std::clamp(mean(&Expression::wry,.39f),-.22f,.22f);
                e.knit=mean(&Expression::knit,.27f)*.78f;
                e.inner=mean(&Expression::inner,.26f)*.9f;
                e.outer=mean(&Expression::outer,.3f)*.75f;
                e.frown=sat(mean(&Expression::frown,.25f));
                e.squint=sat(e.squint);e.wide=sat(e.wide);
                e.blink=ss(.035f,.96f,e.blink);
                e.pucker=sat(e.pucker);e.funnel=sat(e.funnel);
                e.gazeY=std::clamp(e.gazeY,-.29f,.24f);
            }
        }
    }
};
} // namespace jf
