#pragma once
#include "captured.hpp"
#include <map>
#include <set>
#include <sstream>

// What each person wants, line by line. The cue sheets in acting/NN.cue name a
// mood that holds until the next one, and small actions that land on a word.
// This pass sets the slow part of the face from the mood, keeps the quick
// accents already in the take, and lets the spine, shoulders and head carry the
// thought. It never touches the lips' speech, the eyes' target or the timing.
// Hands that rest on something stay exactly where they are.
namespace jf::intent {
struct Mood {
    // face, in the units of Expression
    float smile=0,wry=0,frown=0,cheek=0,squint=0,wide=0,droop=0,inner=0,outer=0,knit=0,arch=0;
    // head: chin down, crown toward their own left, in degrees
    float pitch=0,roll=0;
    // body: forward from the hips in degrees, crown to the left, shoulders up and forward in mm
    float lean=0,sway=0,lift=0,round=0;
    float energy=1; // size of the beats and the idle motion
};
constexpr int CHANNELS=sizeof(Mood)/sizeof(float);
inline float* row(Mood& m){return reinterpret_cast<float*>(&m);}
inline const float* row(const Mood& m){return reinterpret_cast<const float*>(&m);}
// How large the performance plays, on top of the table below.
constexpr float FACE_SIZE=1.3f,BODY_SIZE=1.55f,HEAD_SIZE=1.35f;
// June's brow is sculpted with its inner ends raised, so at rest she looks
// worried. Settle it before any mood is added.
constexpr float JUNE_BROW=-.41f,JUNE_BROW_OUTER=.09f;
// Her eyes are larger than his, so the same lid drop hardly shows.
constexpr float JUNE_LIDS=1.05f;
// Frames: eyes shut for longer than this are meant, not a blink.
constexpr int LONG_BLINK=9;
// How much of a captured performance reaches the body and the face (captured.hpp).
constexpr float TAKE_ACCENTS=.25f;
constexpr float HOLD_HEAD=6.5f,HOLD_CHEST=4.f; // degrees that still count as the same position
constexpr float WALK_TILT=.25f;    // how much of a sideways tilt of the head is left at walking pace
constexpr float CAPTURED_HEAD=1.f,CAPTURED_BODY=1.3f,CAPTURED_FACE=1.15f;

inline const std::map<string,Mood>& moods(){
    static const std::map<string,Mood> table={
        // at rest
        {"plain",   {.smile=.04f,.droop=.08f,.inner=.06f,.energy=.8f}},
        {"tired", {.smile=.02f,.frown=.07f,.droop=.38f,.inner=.2f,.outer=-.12f,.pitch=4.5f,.roll=2.5f,.lean=2.6f,.sway=1.6f,.lift=-9,.round=11,.energy=.5f}},
        {"calm",    {.smile=.09f,.cheek=.07f,.droop=.13f,.inner=.05f,.pitch=.5f,.roll=1.5f,.lift=-4,.energy=.65f}},
        {"steady",  {.squint=.12f,.droop=.05f,.inner=.02f,.knit=.12f,.pitch=1,.lean=1.4f,.lift=-3,.energy=.8f}},
        // humour
        {"dry",     {.smile=.12f,.wry=.19f,.cheek=.12f,.squint=.13f,.droop=.24f,.inner=-.05f,.outer=.06f,.arch=.34f,.pitch=-1.5f,.roll=-3.5f,.lean=-1.6f,.sway=-1.2f,.lift=-3,.energy=.75f}},
        {"deadpan",{.wry=.04f,.droop=.36f,.inner=-.12f,.outer=-.07f,.arch=.06f,.pitch=1,.lean=-.8f,.lift=-5,.energy=.25f}},
        {"amused",  {.smile=.46f,.wry=.09f,.cheek=.41f,.squint=.17f,.inner=.02f,.outer=.13f,.arch=.13f,.pitch=-1.5f,.roll=3,.lean=-1.4f,.sway=1.4f,.lift=2,.energy=1.1f}},
        {"teasing", {.smile=.37f,.wry=.2f,.cheek=.31f,.squint=.16f,.outer=.1f,.arch=.4f,.pitch=1,.roll=5,.lean=2.8f,.sway=1.2f,.lift=2,.energy=1.15f}},
        {"smug",    {.smile=.31f,.wry=.2f,.cheek=.27f,.squint=.14f,.droop=.16f,.outer=.12f,.arch=.27f,.pitch=-5,.roll=-3,.lean=-4,.lift=-2,.energy=1}},
        {"laughing",{.smile=.74f,.cheek=.72f,.squint=.31f,.inner=.08f,.outer=.15f,.pitch=-3,.roll=4,.lean=-1,.lift=7,.round=5,.energy=1.3f}},
        {"rueful",  {.smile=.24f,.wry=.13f,.cheek=.16f,.droop=.2f,.inner=.31f,.pitch=4,.roll=4,.lean=1,.lift=2,.round=6,.energy=.7f}},
        // warmth
        {"warm",    {.smile=.29f,.cheek=.27f,.squint=.09f,.droop=.1f,.inner=.13f,.outer=.05f,.pitch=1.5f,.roll=4.5f,.lean=2.6f,.sway=1.4f,.lift=-3,.energy=.8f}},
        {"tender",  {.smile=.24f,.cheek=.21f,.squint=.05f,.droop=.2f,.inner=.29f,.pitch=3.5f,.roll=6.5f,.lean=3.6f,.sway=1.9f,.lift=-4,.round=3,.energy=.6f}},
        {"hopeful", {.smile=.24f,.cheek=.14f,.wide=.14f,.inner=.25f,.outer=.17f,.pitch=-3,.roll=2,.lean=3.4f,.lift=3,.energy=1.1f}},
        {"delighted",{.smile=.62f,.cheek=.5f,.wide=.2f,.inner=.12f,.outer=.3f,.pitch=-4,.roll=2,.lean=3,.lift=8,.energy=1.45f}},
        {"proud",   {.smile=.2f,.cheek=.15f,.outer=.1f,.pitch=-4,.lean=-1,.lift=2,.round=-9,.energy=1.1f}},
        // conviction
        {"earnest", {.wide=.09f,.inner=.21f,.outer=.09f,.knit=.12f,.pitch=1.5f,.lean=4,.lift=1,.round=3,.energy=1.1f}},
        {"firm",    {.frown=.07f,.squint=.17f,.inner=-.15f,.outer=-.05f,.knit=.29f,.pitch=2,.lean=3,.lift=-2,.energy=1.05f}},
        {"pointed", {.squint=.17f,.inner=-.08f,.knit=.17f,.arch=.32f,.pitch=2.5f,.roll=-2.5f,.lean=3,.energy=1}},
        {"insistent",{.wide=.12f,.inner=-.03f,.outer=.12f,.knit=.22f,.pitch=-1,.lean=5,.lift=5,.round=3,.energy=1.4f}},
        {"sharp",   {.frown=.13f,.squint=.22f,.wide=.06f,.inner=-.3f,.outer=-.06f,.knit=.5f,.pitch=3,.lean=4,.lift=4,.energy=1.35f}},
        {"confident",{.smile=.17f,.wry=.06f,.cheek=.13f,.outer=.12f,.arch=.1f,.pitch=-3,.lean=-1.5f,.lift=-2,.round=-7,.energy=1.2f}},
        {"explaining",{.smile=.05f,.wide=.06f,.inner=.03f,.outer=.17f,.pitch=0,.roll=2,.lean=2,.energy=1.15f}},
        // doubt
        {"curious", {.smile=.12f,.cheek=.06f,.wide=.14f,.inner=.02f,.outer=.29f,.arch=.31f,.pitch=-.5f,.roll=7.5f,.lean=3.8f,.sway=1,.energy=.95f}},
        {"skeptical",{.wry=-.12f,.frown=.05f,.squint=.24f,.droop=.05f,.inner=-.12f,.outer=.05f,.knit=.21f,.arch=.5f,.pitch=-2,.roll=-5,.lean=-3.4f,.sway=-1,.energy=.85f}},
        {"thinking",{.squint=.15f,.droop=.1f,.inner=.1f,.knit=.24f,.arch=.12f,.pitch=2,.roll=-4,.lean=-.5f,.lift=-2,.energy=.6f}},
        {"thrown",  {.frown=.05f,.wide=.27f,.inner=.38f,.outer=.24f,.knit=.05f,.pitch=-3,.lean=-3,.lift=7,.energy=.9f}},
        {"defensive",{.frown=.07f,.wide=.08f,.inner=.16f,.outer=.15f,.knit=.16f,.pitch=-3,.roll=-2,.lean=-3,.lift=9,.round=-2,.energy=1.2f}},
        {"exasperated",{.frown=.08f,.wide=.13f,.droop=.05f,.inner=.05f,.outer=.27f,.knit=.12f,.pitch=-4,.roll=-3,.lean=-2,.lift=6,.energy=1.35f}},
        // weight
        {"serious", {.frown=.04f,.squint=.09f,.droop=.05f,.inner=.02f,.outer=-.04f,.knit=.2f,.pitch=2,.lean=2.4f,.lift=-2,.energy=.7f}},
        {"grim",    {.frown=.16f,.squint=.12f,.droop=.17f,.inner=.1f,.outer=-.12f,.knit=.33f,.pitch=4,.lean=1.5f,.lift=-4,.round=5,.energy=.5f}},
        {"uneasy",  {.frown=.07f,.wide=.1f,.inner=.42f,.outer=.04f,.knit=.2f,.pitch=1,.roll=-2,.lean=-1.6f,.lift=6,.round=6,.energy=.75f}},
        {"scared",  {.frown=.1f,.wide=.34f,.inner=.62f,.outer=.17f,.knit=.24f,.pitch=-1,.lean=-2.5f,.lift=11,.round=9,.energy=.6f}},
        {"sad",    {.frown=.25f,.droop=.29f,.inner=.66f,.outer=-.15f,.knit=.14f,.pitch=7,.roll=3.5f,.lean=1.8f,.lift=-7,.round=13,.energy=.4f}},
        {"hurt",    {.frown=.14f,.wide=.05f,.droop=.08f,.inner=.5f,.knit=.21f,.pitch=1,.roll=3,.lean=-2.4f,.lift=4,.round=6,.energy=.6f}},
        {"bitter",  {.wry=-.17f,.frown=.17f,.squint=.2f,.droop=.14f,.inner=-.05f,.outer=-.07f,.knit=.3f,.pitch=-1,.roll=-3,.lean=-2,.energy=.8f}},
        {"pleading",{.frown=.07f,.wide=.24f,.inner=.72f,.outer=.17f,.knit=.21f,.pitch=-3,.roll=4,.lean=5.5f,.lift=8,.round=4,.energy=1.1f}},
        {"stunned", {.wide=.36f,.inner=.3f,.outer=.27f,.pitch=-2,.lean=-3,.lift=5,.energy=.2f}},
        {"resolved",{.smile=.06f,.squint=.1f,.inner=.1f,.knit=.12f,.pitch=-2,.lean=2,.lift=-2,.round=-5,.energy=.75f}},
        // the other person has the floor
        {"listen",  {.smile=.03f,.droop=.07f,.inner=.07f,.outer=.03f,.pitch=1,.roll=3,.lean=1.2f,.energy=.45f}},
        {"wary",    {.squint=.16f,.droop=.05f,.inner=-.02f,.knit=.17f,.arch=.24f,.pitch=1,.roll=-3,.lean=-2,.energy=.4f}},
        {"concern", {.frown=.04f,.wide=.05f,.inner=.38f,.knit=.12f,.pitch=1.5f,.roll=4,.lean=3,.energy=.45f}},
        {"dread",   {.frown=.09f,.wide=.2f,.inner=.44f,.outer=.04f,.knit=.19f,.pitch=1,.lean=-1.5f,.lift=5,.round=5,.energy=.3f}},
    };
    return table;
}
struct Cue {float t,ease,amount;Mood mood;};
struct Act {float t,amount;string kind;float last=0;};
struct Sheet {vector<Cue> cue[4];vector<Act> act[4];};

inline Role person(const string& s){
    if(s=="JUNE")return JUNE;
    if(s=="FELIX")return FELIX;
    if(s=="OKAFOR")return OKAFOR;
    if(s=="ADA")return ADA;
    throw std::runtime_error("Unknown role on a cue sheet: "+s);
}
inline Sheet read(const string& id){
    Sheet sheet;
    const char* other=getenv("JF_CUES");
    string path=other?string(other):"show/june-felix/acting/"+id+".cue";
    std::ifstream in(path);
    if(!in){
        if(id=="20")return sheet; // the silent curtain call has its own blocking
        throw std::runtime_error("Missing cue sheet "+path);
    }
    string line;
    for(int n=1;std::getline(in,line);n++){
        if(auto hash=line.find('#');hash!=string::npos)line.resize(hash);
        std::istringstream s(line);
        float t,amount=1,ease=.46f;string who,what;
        if(!(s>>t>>who>>what)){
            if(line.find_first_not_of(" \t\r")!=string::npos)
                throw std::runtime_error(path+":"+std::to_string(n)+" is not a cue");
            continue;
        }
        if(s>>amount)s>>ease;
        Role r=person(who);
        static const std::set<string> kinds={"nod","nods","shake","tilt","toss","shrug","sigh","brow","press","recoil","chuckle","still"};
        if(kinds.count(what)){sheet.act[r].push_back({t,amount,what,ease});continue;}
        auto it=moods().find(what);
        if(it==moods().end())throw std::runtime_error(path+":"+std::to_string(n)+" unknown mood "+what);
        sheet.cue[r].push_back({t,fmaxf(ease,.08f),amount,it->second});
    }
    for(auto& track:sheet.cue)std::stable_sort(track.begin(),track.end(),[](auto& a,auto& b){return a.t<b.t;});
    return sheet;
}
// The mood at a moment. The brow leads the change, the body arrives late.
inline Mood at(const vector<Cue>& track,float t,float delay){
    Mood out{};out.energy=0;
    if(track.empty()){out.energy=.6f;return out;}
    auto scaled=[](const Cue& c){
        Mood m=c.mood;float* v=row(m);
        for(int i=0;i<CHANNELS-1;i++)v[i]*=c.amount;
        return m;
    };
    out=scaled(track[0]);
    for(size_t i=1;i<track.size();i++){
        auto& c=track[i];
        float u=ss(c.t-.14f+delay,c.t-.14f+delay+c.ease*(1+1.1f*(delay>0)),t);
        if(u<=0)break;
        Mood next=scaled(c);
        float* a=row(out);const float* b=row(next);
        for(int k=0;k<CHANNELS;k++)a[k]=mix(a[k],b[k],u);
    }
    return out;
}
// Slow, unrepeating drift, about one weight shift every six seconds.
inline float drift(float t,float seed){
    return .47f*sinf(t*.61f+seed*1.7f)+.33f*sinf(t*1.07f+seed*4.1f)+.2f*sinf(t*1.93f+seed*2.3f);
}
struct Motion {float pitch=0,roll=0,yaw=0,lean=0,sway=0,twist=0,lift=0,round=0;};
inline void spin(Frame& f,V o,V axis,float angle){
    f.o=o+rot(f.o-o,axis,angle);f.x=rot(f.x,axis,angle);f.y=rot(f.y,axis,angle);f.z=rot(f.z,axis,angle);
}
// Words land in the neck first, then the chest a tenth of a second later.
inline void actions(const vector<Act>& list,float t,Motion& m,Expression& e,float energy){
    for(auto& a:list){
        float u=t-a.t;
        if(u<-.7f||u>2.6f)continue;
        float k=a.amount;
        auto dip=[&](float s){return bell(s/.115f)-.34f*bell((s+.235f)/.12f)-.12f*bell((s-.31f)/.15f);};
        if(a.kind=="nod"){
            m.pitch+=4.1f*k*dip(u);m.lean+=.95f*k*dip(u-.09f);m.lift-=2.2f*k*bell((u-.06f)/.14f);
        }else if(a.kind=="nods"){
            for(int i=0;i<3;i++)m.pitch+=k*(3.3f-1.05f*i)*bell((u-.3f*i)/.1f);
        }else if(a.kind=="shake"){
            float env=bump(-.19f,.0f,.42f,.82f,u);
            m.yaw+=4.4f*k*env*sinf((u+.19f)*2*pi*1.72f)*(1-.42f*ss(0,.8f,u));
            m.twist+=.6f*k*env*sinf((u+.09f)*2*pi*1.72f);
        }else if(a.kind=="tilt"){
            float env=bump(-.24f,.12f,.71f,1.41f,u);
            m.roll+=6.1f*k*env;m.pitch+=1.4f*fabsf(k)*env;m.sway-=.8f*k*bump(-.1f,.3f,.8f,1.6f,u);
        }else if(a.kind=="toss"){
            m.pitch-=4.7f*k*(bell(u/.15f)-.27f*bell((u+.23f)/.1f));e.outer+=.17f*k*bell(u/.19f);
        }else if(a.kind=="shrug"){
            float env=bump(-.21f,.08f,.29f,.77f,u);
            m.lift+=17*k*env;m.round-=5*k*env;m.roll+=3.6f*k*env;m.pitch-=1.4f*k*env;
            e.outer+=.27f*k*env;e.frown+=.12f*k*env;
        }else if(a.kind=="sigh"){
            float in=bump(-.62f,-.05f,.06f,.95f,u),out=bump(.05f,.95f,1.5f,2.6f,u);
            m.lift+=k*(9*in-9*out);m.lean+=k*(-1.3f*in+2.4f*out);m.pitch+=k*(-2*in+4.4f*out);
            m.round+=7*k*out;e.droop+=.17f*k*out;
        }else if(a.kind=="brow"){
            float env=bump(-.13f,.0f,.17f,.52f,u);
            e.inner+=.21f*k*env;e.outer+=.37f*k*env;e.wide+=.09f*k*env;m.pitch-=1.3f*k*env;
        }else if(a.kind=="press"){
            float env=bump(-.24f,.06f,.5f,1.25f,u);
            m.lean+=3.1f*k*env;m.pitch+=1.3f*k*env;e.knit+=.14f*k*env;
        }else if(a.kind=="recoil"){
            float env=bump(-.05f,.17f,.55f,1.45f,u);
            m.lean-=4.2f*k*env;m.pitch-=3.4f*k*env;m.lift+=9*k*env;e.wide+=.24f*k*env;e.outer+=.27f*k*env;
        }else if(a.kind=="chuckle"){
            float env=bump(-.12f,.09f,.55f,1.35f,u),shake=.5f+.5f*sinf(u*2*pi*4.6f);
            m.lift+=k*env*(3+7*shake);m.pitch+=k*env*(2.1f*shake-1);m.lean+=k*env*.8f*shake;
            e.smile+=.31f*k*env;e.cheek+=.34f*k*env;e.squint+=.14f*k*env;
        }
    }
    float s=.62f+.38f*energy;
    m.pitch*=s;m.lean*=s;m.yaw*=s;
}
// How firmly each hand is resting: 1 stays in the room, 0 travels with the chest.
struct Rest {float hold[2]{},face[2]{};};
inline Rest rest(const Action& a,Role who){
    Rest out;const auto& p=a.actor[who];
    V hip=p.bone[HIPS].o;
    bool seated=hip.y<560;
    for(int i=0;i<2;i++){
        V w=p.bone[i?WRIST_R:WRIST_L].o,palm=.5f*(w+p.finger[i][2][1].xyz);
        float hold=ss(.02f,.3f,p.anchor[i]);
        for(int k=0;k<COUNT;k++)if(a.prop[k].visible)
            {
            float reach=k==BOX?230:k==LAPTOP?110:0; // the big ones are held far from their centre
            hold=fmaxf(hold,ss(330+reach,215+reach,len(palm-a.prop[k].model.o)));
        }
        // the table top, the counter and the arms of a chair
        if(w.y>560)hold=fmaxf(hold,ss(150,72,fabsf(palm.y-660))*ss(1150,900,fabsf(palm.x)));
        if(seated)for(int leg:{THIGH_L,THIGH_R}){
            V s=p.bone[leg].o,d=p.bone[leg+1].o-s;
            float u=sat(dot(palm-s,d)/fmaxf(1,dot(d,d)));
            hold=fmaxf(hold,ss(190,125,len(palm-s-d*u)));
        }
        for(int r=0;r<4;r++)if(r!=who&&a.actor[r].visible)
            for(int h=0;h<2;h++)hold=fmaxf(hold,ss(260,150,len(palm-a.actor[r].bone[h?WRIST_R:WRIST_L].o)));
        out.face[i]=ss(270,185,len(palm-p.skull(who).o));
        out.hold[i]=hold*(1-out.face[i]);
    }
    return out;
}
// A hand at work with something: lifting it, handing it over, eating, a phone at
// the ear. The body holds quiet for that, as a real one does.
struct Task {float body=0,mouth=0;};
inline Task busy(const Take& take,int i,Role who){
    const Action& a=take.frames[i];
    int n=int(take.frames.size());
    const Action &before=take.frames[std::max(0,i-3)],&after=take.frames[std::min(n-1,i+3)];
    const auto& p=a.actor[who];
    V face=p.skull(who).o;
    Task out;
    for(int h=0;h<2;h++){
        V palm=.5f*(p.bone[h?WRIST_R:WRIST_L].o+p.finger[h][2][1].xyz);
        for(int k=0;k<COUNT;k++)if(k!=LAPTOP&&a.prop[k].visible){
            V o=a.prop[k].model.o;
            float near=k==BOX?ss(600,470,len(palm-o)):ss(420,280,len(palm-o)),speed=0;
            if(near<=0)continue;
            if(before.prop[k].visible&&after.prop[k].visible)speed=5*len(after.prop[k].model.o-before.prop[k].model.o);
            float meal=k!=SANDWICH&&k!=PHONE&&k!=MUG&&k!=MUG2&&k!=TUMBLER?0:ss(520,380,len(palm-o))*ss(400,310,len(o-face));
            out.body=fmaxf(out.body,fmaxf(near*ss(60,220,speed),meal));
            if(k!=PHONE&&k!=LETTER)out.mouth=fmaxf(out.mouth,meal);
        }
    }
    return out;
}
// What someone carries goes where their shoulders go. How far each prop is off every surface and in
// this person's hands alone: 1 travels with them, 0 stays in the room.
struct Load {float hand[2]{},prop[COUNT]{};};
inline Load load(const Action& a,Role who){
    Load out;const auto& p=a.actor[who];
    const bool seated=p.bone[HIPS].o.y<560;
    auto palm=[&](int r,int h){auto& q=a.actor[r];return .5f*(q.bone[h?WRIST_R:WRIST_L].o+q.finger[h][2][1].xyz);};
    for(int k=0;k<COUNT;k++)if(a.prop[k].visible&&k!=LAPTOP){
        const V o=a.prop[k].model.o;
        const float reach=k==BOX?230:0;
        const bool onTable=fabsf(o.x)<640&&fabsf(o.z)<480;
        const float off=seated||onTable?ss(690,770,fminf(o.y,fmaxf(palm(who,0).y,palm(who,1).y))):ss(950,1000,o.y);
        float mine=0,theirs=0,near[2];
        for(int h=0;h<2;h++){near[h]=ss(300+reach,210+reach,len(palm(who,h)-o));mine=fmaxf(mine,near[h]);}
        for(int r=0;r<4;r++)if(r!=who&&a.actor[r].visible)for(int h=0;h<2;h++)
            theirs=fmaxf(theirs,ss(430+reach,300+reach,len(palm(r,h)-o)));
        out.prop[k]=off*mine*(1-theirs);
        for(int h=0;h<2;h++)out.hand[h]=fmaxf(out.hand[h],off*near[h]*(1-theirs));
    }
    // a spoon over a tub: both hands and both things move as one
    if(len(palm(who,0)-palm(who,1))<420){
        const float both=fmaxf(out.hand[0],out.hand[1]);
        if(both>0&&out.hand[0]>0&&out.hand[1]>0)out.hand[0]=out.hand[1]=both;
    }
    return out;
}
// The kitchen table's board, in the set's millimetres.
const V BOARD{0,611,0},BOARD_HALF{550,19,390};
// From the middle of a forearm or upper arm to the kitchen table's board.
inline float overTable(const Pose& p,int h){
    int U=h?UPPER_R:UPPER_L;
    V s=p.bone[U].o,e=p.bone[U+1].o,w=p.bone[U+2].o;
    float least=1e3f;
    auto test=[&](V v){
        V d=simd_abs(v-BOARD)-BOARD_HALF;
        least=fminf(least,len(simd_max(d,V{}))+fminf(simd_reduce_max(d),0));
    };
    for(float u:{.55f,.8f,1.f})test(mix(s,e,u));
    for(float u:{.2f,.4f,.6f})test(mix(e,w,u));
    return least;
}
// Bend, thumb side, little-finger side, palm up, palm down: degrees at one wrist.
constexpr float WRIST_LIMIT[]={51,28,32,47,48};
inline std::array<float,5> bends(const Pose& q,int h){
    Frame palm=Hand::plane(q,h);
    V fore=unit(q.bone[h?WRIST_R:WRIST_L].o-q.bone[h?ELBOW_R:ELBOW_L].o);
    auto at=[&](V axis){return asinf(std::clamp(dot(fore,axis),-1.f,1.f))/deg;};
    float side=at(palm.x)*(h?-1:1),pitch=at(palm.y);
    return {acosf(std::clamp(dot(fore,palm.z),-1.f,1.f))/deg,side,-side,pitch,-pitch};
}
// How far a sleeve presses into the shirt, mm: the same trunk and the same five
// places along the arm that roomForSleeve() keeps clear.
inline float crowd(const Pose& p,Role who,int h){
    int U=h?UPPER_R:UPPER_L;
    const Frame& chest=p.bone[CHEST];
    V s=p.bone[U].o,e=p.bone[U+1].o,w=p.bone[U+2].o;
    float scale=len(p.bone[UPPER_L].o-p.bone[UPPER_R].o)/334.f,height=len(p.bone[NECK].o-chest.o)/156.2f;
    if(scale<.05f||height<.05f)return -100;
    float most=-100;
    for(float u:{-.3f,-.15f,.03f,.234f,.42f}){
        V v=chest.local(u<0?mix(e,s,-u):mix(e,w,u));
        float y=v.y/height;
        float rx=165+17*bell((y-49)/88)+14*ss(-125,-305,y);
        float rz=119+12*bell((y-1)/96)+13*ss(-158,-305,y);
        float need=(1-hypotf(v.x/(scale*rx),(v.z/scale-7)/rz))*134+(who==JUNE?60.f:56.f)-2*u;
        if(y>176||y<-372)continue;
        most=fmaxf(most,need*ss(176,120,y));
    }
    return most;
}
// Degrees the elbow is bent. A straight arm is 0.
inline float elbowBend(const Pose& p,int h){
    int U=h?UPPER_R:UPPER_L;
    V e=p.bone[U+1].o;
    return 180-acosf(std::clamp(dot(unit(p.bone[U].o-e),unit(p.bone[U+2].o-e)),-1.f,1.f))/deg;
}
// With the hand planted and the shoulder moving, the elbow is free to swing
// around the line between them. Find the swing that spares the wrist and stays
// off the table, and use no more of it than needed.
inline void swivel(Pose& p,const Pose& was,Role who,int h){
    int U=h?UPPER_R:UPPER_L;
    V s=p.bone[U].o,w=p.bone[U+2].o,e0=p.bone[U+1].o,axis=unit(w-s);
    V c=s+axis*dot(axis,e0-s);
    auto then=bends(was,h);
    float floor=overTable(was,h),snug=fmaxf(-6,crowd(was,who,h));
    auto cost=[&](float angle){
        p.bone[U+1].o=c+rot(e0-c,axis,angle*deg);
        auto now=bends(p,h);
        float sum=.0016f*sq(angle);
        for(int k=0;k<5;k++)sum+=sq(fmaxf(0,now[k]-fmaxf(WRIST_LIMIT[k]-3,then[k])));
        sum+=sq(.6f*fmaxf(0,fminf(96,floor)-overTable(p,h)));
        sum+=sq(.6f*fmaxf(0,crowd(p,who,h)-snug));
        return sum;
    };
    float best=0,least=cost(0);
    for(float a=-44;a<=44;a+=4)if(float v=cost(a);v<least){least=v;best=a;}
    for(float step=2;step>.2f;step*=.5f)for(float a:{best-step,best+step})if(float v=cost(a);v<least){least=v;best=a;}
    p.bone[U+1].o=c+rot(e0-c,axis,best*deg);
}
// Each wrist stays inside what is comfortable, no elbow drops into the table, locks
// straight or folds its sleeve shut, and no forearm sinks into the shirt.
inline bool easy(const Pose& p,const Pose& was,Role who){
    for(int h=0;h<2;h++){
        float now=elbowBend(p,h),then=elbowBend(was,h);
        if(now<fminf(35,then-2.5f)||now>fmaxf(104,then+3.5f))return false;
        if(crowd(p,who,h)>fmaxf(-9,crowd(was,who,h)+1.2f))return false;
    }
    for(int h=0;h<2;h++){
        float gap=overTable(p,h);
        if(float before=overTable(was,h);gap<fminf(88,before-1)||gap<fminf(120,before-14))return false;
    }
    for(int h=0;h<2;h++){
        auto now=bends(p,h),then=bends(was,h);
        for(int k=0;k<5;k++)if(now[k]>fmaxf(WRIST_LIMIT[k],then[k]+1.2f))return false;
    }
    return true;
}
inline void arm(Pose& p,const Pose& was,int i,V shift,float cheek){
    int U=i?UPPER_R:UPPER_L;
    V s0=was.bone[U].o,e0=was.bone[U+1].o,w0=was.bone[U+2].o;
    V& s=p.bone[U].o;V& e=p.bone[U+1].o;V& w=p.bone[U+2].o;
    // A hand on the face turns with the head. Everything else keeps its angle.
    const Frame &from=was.bone[HEAD],&to=p.bone[HEAD];
    auto carry=[&](V v){return mix(v+shift,to.at(from.local(v)),cheek);};
    auto turn=[&](V v){return mix(v,to.dir(V{dot(v,from.x),dot(v,from.y),dot(v,from.z)}),cheek);};
    Frame& wrist=p.bone[U+2];
    if(cheek>.001f)wrist=Frame::look(w0,unit(turn(wrist.z)),unit(turn(wrist.y)));
    w=carry(w0);
    V hand=w-w0;
    for(auto& digit:p.finger[i])for(auto& q:digit)q.xyz=carry(q.xyz);
    float a=len(e0-s0),b=len(w0-e0);
    V d=w-s;float reach=len(d),full=(a+b)*.9985f;
    if(reach>full){ // the shoulder gives before the hand slips
        V give=d*((reach-full)/reach);
        s+=give;d-=give;reach=full;
    }
    reach=fmaxf(reach,fabsf(a-b)+.5f);
    V line=unit(d);
    float along=(sq(a)-sq(b)+sq(reach))/(2*reach);
    V pole=e0+.5f*(s-s0+hand)-s;
    V side=pole-line*dot(line,pole);
    V elbow=s+line*along+unit(side,-Y)*root(sq(a)-sq(along));
    V turned=elbow-e0;
    e+=turned;
}
// The take's own head and chest never rest: small waves from start to end. People hold a position until
// something makes them leave it. Average each moment with the moments around it that hold nearly the same
// position: waves inside a position flatten out, and the step to the next one stays.
struct Bearing {V y{},z{};};
inline vector<Bearing> holdStill(const vector<Bearing>& raw,float degrees,float seconds){
    vector<Bearing> now=raw;
    const int n=int(raw.size()),R=int(seconds*30*2);
    const float same=degrees*deg;
    for(int pass=0;pass<3;pass++){
        auto was=now;
        for(int i=0;i<n;i++){
            Bearing sum{};
            for(int k=std::max(0,i-R);k<=std::min(n-1,i+R);k+=2){
                float off=sqrtf(dot(was[k].z-was[i].z,was[k].z-was[i].z)+dot(was[k].y-was[i].y,was[k].y-was[i].y));
                float w=bell((k-i)/(seconds*30))*bell(off/same);
                sum.y+=was[k].y*w;sum.z+=was[k].z*w;
            }
            now[i]={unit(sum.y),unit(sum.z)};
        }
    }
    // a step takes about a third of a second, not one frame
    auto was=now;
    for(int i=0;i<n;i++){
        Bearing sum{};
        for(int k=-10;k<=10;k++){float w=bell(k/4.6f);auto& b=was[std::clamp(i+k,0,n-1)];sum.y+=b.y*w;sum.z+=b.z*w;}
        now[i]={unit(sum.y),unit(sum.z)};
    }
    return now;
}
// Turn the bones from..to about o by the rotation that takes one bearing to another.
inline void reorient(Pose& p,std::initializer_list<int> bones,V o,const Bearing& from,const Bearing& to,float w){
    if(w<=.001f)return;
    Frame a=Frame::look({},from.z,from.y),b=Frame::look({},unit(mix(from.z,to.z,w)),unit(mix(from.y,to.y,w)));
    auto turn=[&](V v){return b.x*dot(v,a.x)+b.y*dot(v,a.y)+b.z*dot(v,a.z);};
    for(int k:bones){Frame& f=p.bone[k];f.o=o+turn(f.o-o);f.x=turn(f.x);f.y=turn(f.y);f.z=turn(f.z);}
}
inline void intend(Take& take){
    Sheet sheet=read(take.id);
    const captured::Track real=captured::read(take.id);
    int n=int(take.frames.size());
    float Expression::*face[]={&Expression::smile,&Expression::wry,&Expression::frown,&Expression::cheek,&Expression::squint,
        &Expression::wide,&Expression::droop,&Expression::inner,&Expression::outer,&Expression::knit,&Expression::arch};
    constexpr int F=11;
    for(int r=0;r<4;r++){
        if(sheet.cue[r].empty())continue;
        Role who=Role(r);
        float scale=who==JUNE?1:who==ADA?.76f:1.06f,seed=1.31f*r+.17f*take.duration;
        for(int start=0;start<n;){
            if(!take.frames[start].actor[r].visible){start++;continue;}
            int end=start;
            while(end<n&&take.frames[end].actor[r].visible)end++;
            int count=end-start;
            vector<std::array<float,F>> raw(count);
            vector<Rest> held(count);
            vector<float> pace(count);
            vector<Task> task(count);
            vector<Load> loads(count);
            vector<float> lips(count); // how much the lips are busy with a consonant
            vector<float> shut(count); // eyes the scene itself closes: a hand rubbing them, a long wince. Blinks are the capture's
            for(int i=0;i<count;i++){
                auto& p=take.frames[start+i].actor[r];
                for(int c=0;c<F;c++)raw[i][c]=p.e.*face[c];
                lips[i]=sat(fmaxf(fmaxf(p.e.close,p.e.press),fmaxf(p.e.tuck,.9f*fmaxf(p.e.pucker,p.e.funnel))));
                held[i]=rest(take.frames[start+i],who);
                task[i]=busy(take,start+i,who);
                if(real.has(r))loads[i]=load(take.frames[start+i],who);
                // "still 1" holds the mouth as well, for a spoon between the lips.
                for(auto& c:sheet.act[r])if(c.kind=="still"&&c.amount>=1)
                    task[i].mouth=fmaxf(task[i].mouth,bump(c.t-.35f,c.t,c.t+c.last,c.t+c.last+.5f,take.frames[start+i].time));
                int a=std::max(0,i-4),b=std::min(count-1,i+4);
                pace[i]=len(take.frames[start+a].actor[r].bone[HIPS].o-take.frames[start+b].actor[r].bone[HIPS].o)*30.f/fmaxf(1,b-a);
            }
            for(int i=0;i<count;){
                auto lid=[&](int k){return k<0||k>=count?0.f:take.frames[start+k].actor[r].e.blink;};
                if(lid(i)<.5f){i++;continue;}
                int a=i,b=i;while(b+1<count&&lid(b+1)>=.5f)b++;
                i=b+1;
                if(b-a+1<LONG_BLINK)continue;
                while(lid(a-1)>.01f&&lid(a-1)<=lid(a))a--;
                while(lid(b+1)>.01f&&lid(b+1)<=lid(b))b++;
                for(int k=a;k<=b;k++)shut[k]=lid(k);
                if(getenv("JF_ROOM"))fprintf(stderr,"%s role %d keeps its eyes shut %.2f-%.2f s\n",take.id.c_str(),r,take.frames[start+a].time,take.frames[start+b].time);
            }
            auto mean=[&](auto value,int i,int radius,float width){
                float sum=0,w=0;
                for(int k=-radius;k<=radius;k++){
                    float f=bell(k/width);sum+=f*value(std::clamp(i+k,0,count-1));w+=f;
                }
                return sum/w;
            };
            vector<float> gain(count,1),calm(count,1);
            // With a captured performance the take only says where the body and the look go.
            const bool live=real.has(r);
            vector<Bearing> chestHeld,headHeld;
            vector<float> settled(count); // how far to trust the calm version: not on a walk, not with a spoon at the lips
            if(live){
                vector<Bearing> chest(count),head(count);
                for(int i=0;i<count;i++){
                    auto& p=take.frames[start+i].actor[r];
                    chest[i]={p.bone[CHEST].y,p.bone[CHEST].z};head[i]={p.bone[HEAD].y,p.bone[HEAD].z};
                }
                chestHeld=holdStill(chest,HOLD_CHEST,.9f);headHeld=holdStill(head,HOLD_HEAD,.9f);
                for(int i=0;i<count;i++)
                    settled[i]=ss(420,120,mean([&](int j){return pace[j];},i,8,4))*(1-mean([&](int j){return fmaxf(task[j].mouth,.6f*task[j].body);},i,12,6));
            }
            V carried{}; // how far the last performed pose took what it carries
            auto perform=[&](int i,float size,float nod){
                const Action& a=take.frames[start+i];Pose p=a.actor[r];const Pose was=p;
                float t=a.time;
                if(live){
                    float w=settled[i]*(.25f+.75f*size);
                    Bearing look{p.bone[HEAD].y,p.bone[HEAD].z};
                    reorient(p,{SPINE,CHEST,NECK,HEAD,CLAV_L,UPPER_L,CLAV_R,UPPER_R},p.bone[HIPS].o,{p.bone[CHEST].y,p.bone[CHEST].z},chestHeld[i],w);
                    reorient(p,{HEAD},p.bone[HEAD].o,{p.bone[HEAD].y,p.bone[HEAD].z},look,1);
                    reorient(p,{HEAD},mix(p.bone[HEAD].o,p.bone[NECK].o,.4f),look,headHeld[i],settled[i]*nod);
                }
                Mood brow=at(sheet.cue[r],t,0),body=at(sheet.cue[r],t,.11f);
                // A written laugh or gasp in the take outranks the mood.
                float base[F];
                for(int c=0;c<F;c++)base[c]=mean([&](int k){return raw[k][c];},i,54,21);
                float event=fmaxf(ss(.42f,.78f,base[0]),ss(.4f,.7f,base[5]));
                float k=(who==JUNE?.84f:.71f)*(1-.72f*event),bite=1-mean([&](int j){return task[j].mouth;},i,15,7);
                // B, P, M, F and W need their own shape. The smile waits for them.
                float shaped=1-.95f*mean([&](int j){return lips[j];},i,3,1.5f);
                const float* mark=row(brow);
                const captured::Moment none{},&now=live?real.at(r,start+i):none,&lately=live?real.mood(r,start+i):none;
                // the same expressions, in the order of face[]
                auto faceOf=[](const captured::Moment& m){return std::array<float,F>{m.smile,m.wry,m.frown,m.cheek,m.squint,m.wide,m.droop,m.inner,m.outer,m.knit,m.arch};};
                const auto quick=faceOf(now),steady=faceOf(lately);
                for(int c=0;c<F;c++){
                    float want=mark[c]*FACE_SIZE;
                    // The captured face holds the feeling when it speaks these very words. Otherwise the cue
                    // sheet has the larger say in the mood, and the capture in how it moves.
                    if(live)want=mix(want,steady[c]*CAPTURED_FACE,now.trust)+(quick[c]-steady[c])*CAPTURED_FACE;
                    if(who==JUNE&&face[c]==&Expression::inner)
                        want+=JUNE_BROW*(1-.8f*ss(.14f,.45f,mark[c])); // sorrow keeps its brow
                    if(who==JUNE&&face[c]==&Expression::outer)want+=JUNE_BROW_OUTER;
                    if(who==JUNE&&face[c]==&Expression::droop)want*=JUNE_LIDS;
                    const float accent=live?mix(TAKE_ACCENTS,1.f,event):1.f; // the take's own quick expressions
                    p.e.*face[c]=mix(base[c],raw[i][c],accent)+k*(c<5?bite:1)*(c<4?shaped:1)*(want-base[c]);
                }
                Motion m;
                if(!live)actions(sheet.act[r],t,m,p.e,body.energy);
                else p.e.blink=fmaxf(shut[i],fmaxf(now.blink,.15f*p.e.blink));
                for(auto c:{&Expression::smile,&Expression::frown,&Expression::cheek,&Expression::squint,&Expression::wide,&Expression::droop})
                    p.e.*c=std::clamp(p.e.*c,0.f,1.f);
                p.e.wry=std::clamp(p.e.wry,-.26f,.26f);
                // Seated or standing still they breathe and settle. Walking has its own rhythm.
                float still=ss(420,90,mean([&](int j){return pace[j];},i,8,4));
                float idle=.55f+.45f*body.energy,breath=sinf(2*pi*t/(3.4f+.45f*r)+seed);
                if(live){
                    // Real people hold still, then move everything at once. No drift on top.
                    const float mood=1-now.trust;
                    m.pitch=CAPTURED_HEAD*now.pitch+mood*HEAD_SIZE*body.pitch;
                    m.yaw=CAPTURED_HEAD*now.yaw;
                    // A head tips in conversation. On a walk it stays level.
                    m.roll=(CAPTURED_HEAD*now.roll+.4f*mood*HEAD_SIZE*body.roll)*mix(WALK_TILT,1.f,still);
                    m.lean=CAPTURED_BODY*now.lean+mood*BODY_SIZE*body.lean+.24f*breath;
                    m.sway=CAPTURED_BODY*now.sway+.5f*mood*BODY_SIZE*body.sway;
                    m.twist=.22f*CAPTURED_HEAD*lately.yaw;
                    m.lift=CAPTURED_BODY*now.lift+mood*BODY_SIZE*body.lift+1.5f*breath;
                    m.round=mood*BODY_SIZE*body.round-1.1f*breath;
                }else{
                    m.pitch+=HEAD_SIZE*body.pitch+idle*1.25f*drift(t*1.31f,seed+3);
                    m.roll+=HEAD_SIZE*body.roll+idle*1.5f*drift(t*.93f,seed+5);
                    m.yaw+=idle*1.6f*drift(t*.81f,seed+7);
                    m.lean+=BODY_SIZE*body.lean+idle*1.05f*drift(t*.77f,seed)+.28f*breath;
                    m.sway+=BODY_SIZE*body.sway+idle*1.35f*drift(t*.59f,seed+9);
                    m.twist+=idle*1.5f*drift(t*.67f,seed+11);
                    m.lift+=BODY_SIZE*body.lift+1.9f*breath;
                    m.round+=BODY_SIZE*body.round-1.3f*breath;
                }
                float propped=mean([&](int j){return fmaxf(held[j].face[0],held[j].face[1]);},i,14,6);
                float stage=size*(.35f+.65f*still)*(1-.58f*propped);
                float head=nod*(.25f+.75f*size)*(1-.63f*propped);
                m.lean*=stage;m.sway*=stage;m.twist*=stage;m.lift*=stage;m.round*=stage;
                // Bend at the hips, then through the ribs. The eyes stay level.
                Frame pelvis=p.bone[HIPS],chest=p.bone[CHEST];
                V over=unit(V{chest.z.x,0,chest.z.z},Z),right=unit(cross(Y,over));
                auto bend=[&](int from,V o,float share){
                    for(int b=from;b<=UPPER_R;b++){
                        if(b==ELBOW_L||b==WRIST_L)continue;
                        spin(p.bone[b],o,right,share*m.lean*deg);
                        spin(p.bone[b],o,over,-share*m.sway*deg);
                        spin(p.bone[b],o,Y,share*m.twist*deg);
                    }
                };
                bend(SPINE,pelvis.o,.52f);
                bend(CHEST,p.bone[SPINE].o,.48f);
                V up=p.bone[CHEST].y,front=p.bone[CHEST].z;
                for(int b:{CLAV_L,UPPER_L,CLAV_R,UPPER_R})
                    p.bone[b].o+=scale*(b==CLAV_L||b==CLAV_R?.4f:1.f)*(up*m.lift+front*m.round);
                // The neck gives back most of the lean so the look stays on its mark.
                V base0=p.bone[NECK].o;
                Frame& skull=p.bone[HEAD];
                V side=skull.x,fore=skull.z;
                spin(skull,base0,side,(-.71f*m.lean+.55f*head*m.pitch)*deg);
                spin(skull,skull.o,side,.45f*head*m.pitch*deg);
                spin(skull,base0,fore,(.66f*m.sway-.45f*head*m.roll)*deg);
                spin(skull,skull.o,fore,-.55f*head*m.roll*deg);
                spin(skull,skull.o,Y,(head*m.yaw-.7f*m.twist)*deg);
                if(live){
                    // the chin comes forward or draws back on the neck, the face stays level
                    float reach=std::clamp(head*scale*now.thrust/fmaxf(40,len(skull.o-base0)),-.3f,.3f);
                    spin(skull,base0,side,reach);
                    spin(skull,skull.o,side,-reach);
                }
                V moved=p.bone[CHEST].o-chest.o;
                carried=.5f*(p.bone[UPPER_L].o-was.bone[UPPER_L].o+p.bone[UPPER_R].o-was.bone[UPPER_R].o);
                // the hand is never quite as still as the shoulder
                carried+=size*V{2.6f*drift(t*1.1f,seed+21),3.4f*drift(t*.9f,seed+23)+1.2f*breath,2.2f*drift(t*1.3f,seed+27)};
                for(int h=0;h<2;h++){
                    float hold=mean([&](int j){return held[j].hold[h];},i,12,5);
                    float cheek=mean([&](int j){return held[j].face[h];},i,12,5);
                    V free=.72f*moved+.5f*(p.bone[h?UPPER_R:UPPER_L].o-was.bone[h?UPPER_R:UPPER_L].o-moved);
                    float aloft=mean([&](int j){return loads[j].hand[h];},i,10,4);
                    arm(p,was,h,mix(free*(1-hold),carried,aloft),cheek);
                    if(size>0)swivel(p,was,who,h);
                }
                return p;
            };
            // The largest performance each moment has room for.
            for(int i=0;i<count;i++){
                float t=take.frames[start+i].time,room=1-task[i].body;
                for(auto& c:sheet.act[r])if(c.kind=="still")
                    room=fminf(room,1-c.amount*bump(c.t-.35f,c.t,c.t+c.last,c.t+c.last+.5f,t));
                const Pose& was=take.frames[start+i].actor[r];
                calm[i]=fmaxf(0,room);
                while(room>.02f&&!easy(perform(i,room,1),was,who))room=room>.2f?room-.16f:0;
                gain[i]=fmaxf(0,room);
            }
            auto settle=[&](const vector<float>& v){
                vector<float> least(count,1),out(count);
                for(int i=0;i<count;i++)for(int k=std::max(0,i-9);k<=std::min(count-1,i+9);k++)
                    least[i]=fminf(least[i],v[k]);
                for(int i=0;i<count;i++)out[i]=mean([&](int k){return least[k];},i,9,5);
                return out;
            };
            gain=settle(gain);calm=settle(calm);
            if(getenv("JF_ROOM")){
                float g=0,c=0;int shut=0;for(int i=0;i<count;i++){g+=gain[i];c+=calm[i];shut+=gain[i]<.3f;}
                fprintf(stderr,"%s role %d frames %d-%d  body %.2f  allowed by the task %.2f  below a third %d%%\n",take.id.c_str(),r,start,end,g/count,c/count,100*shut/count);
            }
            vector<Pose> played(count);
            for(int i=0;i<count;i++){
                played[i]=perform(i,gain[i],calm[i]);
                if(live)for(int k=0;k<COUNT;k++)if(take.frames[start+i].prop[k].visible)
                    take.frames[start+i].prop[k].model.o+=carried*mean([&](int j){return loads[j].prop[k];},i,10,4);
            }
            for(int i=0;i<count;i++)take.frames[start+i].actor[r]=played[i];
            start=end;
        }
    }
}
// Last look at the sleeves. The passes after intend() set the elbows again from
// the new shoulders, and a deep lean can put a forearm into the table. Swing it
// out just far enough, and ease in and out of the swing.
constexpr float SLEEVE[]={58,64}; // mm from the bone to the board. His rolled cuff is thicker.
inline void clearBoard(Take& take){
    int n=int(take.frames.size());
    for(Role who:{JUNE,FELIX})for(int h=0;h<2;h++){
        int U=h?UPPER_R:UPPER_L;
        const float room=SLEEVE[who];
        auto swing=[&](Pose& p,V e0,float angle){
            V s=p.bone[U].o,axis=unit(p.bone[U+2].o-s),c=s+axis*dot(axis,e0-s);
            p.bone[U+1].o=c+rot(e0-c,axis,angle*deg);
        };
        vector<float> want(n),wide(n);
        for(int i=0;i<n;i++){
            Pose p=take.frames[i].actor[who];
            if(!p.visible||overTable(p,h)>=room)continue;
            V e0=p.bone[U+1].o;
            const float snug=fmaxf(-6,crowd(p,who,h));
            auto cost=[&](float angle){
                swing(p,e0,angle);
                float sum=.0022f*sq(angle)+sq(fmaxf(0,room-overTable(p,h)));
                sum+=sq(1.2f*fmaxf(0,crowd(p,who,h)-snug));
                auto now=bends(p,h);
                for(int k=0;k<5;k++)sum+=sq(1.5f*fmaxf(0,now[k]-WRIST_LIMIT[k]-3));
                return sum;
            };
            float best=0,least=cost(0);
            for(float a=-54;a<=54;a+=3)if(float v=cost(a);v<least){least=v;best=a;}
            for(float step=1.5f;step>.15f;step*=.5f)for(float a:{best-step,best+step})if(float v=cost(a);v<least){least=v;best=a;}
            want[i]=best;
        }
        for(int i=0;i<n;i++)for(int k=std::max(0,i-8);k<=std::min(n-1,i+8);k++)
            if(float v=want[k]*ss(9,3,abs(i-k));fabsf(v)>fabsf(wide[i]))wide[i]=v;
        for(int i=0;i<n;i++){
            float sum=0,mass=0;
            for(int k=-8;k<=8;k++){float w=bell(k/3.2f);sum+=w*wide[std::clamp(i+k,0,n-1)];mass+=w;}
            Pose& p=take.frames[i].actor[who];
            if(p.visible&&fabsf(sum)>.01f)swing(p,p.bone[U+1].o,sum/mass);
        }
    }
}
} // namespace jf::intent
