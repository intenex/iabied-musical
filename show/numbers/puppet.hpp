#pragma once
// A performer: a body posed by a few plain controls (hips, spine, head, each hand, a face) that blend from cue to cue,
// with the beat, the breath and the feet added underneath. The skeleton, hands and face are June and Felix's own.
//
//   Part june(JUNE,score);
//   june.at(S.at("ladies")).arms(WELCOME).face(DELIGHT).over(.5f);
//
// Distances are fractions of the arm's length from the shoulder: x outwards, y up, z forwards.
#include "score.hpp"
#include "portrait.hpp"
#include "curtain/cast.hpp"
#include <functional>
#include "../figure/figure.hpp"

namespace jf::numbers {
// ---------------------------------------------------------------- hands
struct Fingers {
    float curl[4][3]{};   // index to little, knuckle to tip, radians towards the palm
    float fan=0;          // spread of the fingers
    V thumb{-.55f,-.55f,.62f};  // x away from the palm on the thumb's side
    float hook=.25f;      // bend of the thumb's own joints
};
inline Fingers fingers(float a,float b,float c,float d,float fan,V thumb,float hook=.25f){
    Fingers f;float base[4]={a,b,c,d};
    for(int i=0;i<4;i++){f.curl[i][0]=base[i]*.62f;f.curl[i][1]=base[i]*1.12f;f.curl[i][2]=base[i]*.78f;}
    f.fan=fan;f.thumb=thumb;f.hook=hook;return f;
}
const Fingers RELAX=fingers(.28f,.42f,.52f,.62f,.05f,V{.42f,-.52f,.74f});
const Fingers OPEN=fingers(.02f,.05f,.08f,.10f,.17f,V{.86f,-.16f,.50f},.06f);
const Fingers FLAT=fingers(.04f,.06f,.08f,.10f,.03f,V{.52f,-.22f,.82f},.08f);
const Fingers POINT=fingers(.03f,1.42f,1.50f,1.52f,.0f,V{.26f,-.70f,.52f},.72f);
const Fingers FIST=fingers(1.42f,1.46f,1.50f,1.52f,.0f,V{.16f,-.76f,.50f},.80f);
const Fingers GRIP=fingers(1.02f,1.08f,1.14f,1.20f,.02f,V{.34f,-.80f,.44f},.55f);
const Fingers PINCH=fingers(.74f,.52f,.40f,.34f,.09f,V{.28f,-.62f,.72f},.34f);
const Fingers SPRAY=fingers(-.05f,.02f,.12f,.18f,.24f,V{.90f,-.10f,.40f},.0f);

struct Arm {
    V at{.135f,-.935f,.145f};   // the wrist
    V point{.02f,-.95f,.31f};   // where the fingers point
    V back{.93f,.10f,.32f};     // which way the back of the hand faces
    V pole{.42f,-.30f,-.92f};   // which way the elbow goes
    Fingers f=RELAX;
    float lips=0;                // 1: wherever the head is, the tip of the index finger is on the lips
    float meet=0;                // 1: `at`'s x counts from the middle of the body, not the shoulder, and the two hands keep their places to each other: they touch
};
struct Arms {Arm l,r;Arms(){}Arms(Arm both):l(both),r(both){}Arms(Arm a,Arm b):l(a),r(b){}};
inline Arm with(Arm a,const Fingers& f){a.f=f;return a;}

// ---------------------------------------------------------------- the pose library
constexpr float HUSH_UP=7,HUSH_OUT=97;   // where a hushing fingertip rests: above the line of the mouth, and out from the middle of the head (the lips are at 87)
const Arm DOWN{};
const Arm WELCOME{{.74f,-.02f,.46f},{.78f,.30f,.45f},{.10f,-.92f,.30f},{.30f,-.95f,-.30f},OPEN};
const Arm OFFER{{.30f,-.34f,.66f},{.35f,.12f,.93f},{.05f,-1,.12f},{.35f,-.95f,-.20f},OPEN};
const Arm ALOFT{{.52f,.76f,.26f},{.42f,.88f,.12f},{.30f,-.10f,-.95f},{.90f,.05f,-.40f},SPRAY};
const Arm VEE{{.70f,.58f,.24f},{.66f,.74f,.10f},{.20f,-.10f,-.97f},{.60f,-.20f,-.70f},SPRAY};
const Arm HIGH{{.20f,.92f,.24f},{.10f,.98f,.12f},{.10f,-.06f,-.99f},{.90f,.05f,-.40f},SPRAY};         // straight up, between two people in a line
const Arm HIP{{.30f,-.68f,.10f},{-.62f,-.42f,.62f},{.42f,.62f,.66f},{1,-.05f,-.42f},fingers(.5f,.62f,.7f,.8f,.04f,V{.5f,-.3f,-.4f})};
const Arm AHEAD{{.12f,.02f,.90f},{0,.06f,1},{.12f,1,0},{.55f,-.80f,-.1f},POINT};
const Arm WAG{{.34f,-.10f,.58f},{-.05f,.98f,.16f},{.10f,.10f,-1},{.55f,-.85f,.05f},POINT};
const Arm HEART{{-.26f,-.26f,.42f},{-.94f,.30f,.05f},{.05f,.10f,1},{.90f,-.55f,.10f},FLAT};
const Arm STOPIT{{.22f,.02f,.78f},{.02f,.98f,.12f},{0,.12f,-1},{.60f,-.80f,0},FLAT};
const Arm SHRUG{{.52f,-.42f,.42f},{.78f,.22f,.56f},{.08f,-.98f,.16f},{.05f,-.82f,-.62f},OPEN};
const Arm POISED{{-.24f,-.38f,.56f},{-.62f,.62f,.42f},{.42f,.10f,.86f},{.80f,-.62f,-.05f},fingers(.55f,.6f,.66f,.72f,0,V{.2f,-.5f,.8f})};
// Two hands that touch. x counts from the middle of the body.
const Fingers LACED=[]{Fingers f;const float a[4]={1.00f,1.04f,1.08f,1.12f};for(int i=0;i<4;i++){f.curl[i][0]=a[i];f.curl[i][1]=1.02f;f.curl[i][2]=.42f;}f.fan=.0f;f.thumb=V{.34f,-.42f,.80f};f.hook=.35f;return f;}();
const Arms CLASP{Arm{{.066f,-.392f,.500f},{-.26f,.42f,.87f},{.95f,.10f,.20f},{.80f,-.62f,-.05f},LACED,0,1},Arm{{.066f,-.408f,.508f},{-.26f,.42f,.87f},{.95f,.10f,.20f},{.80f,-.62f,-.05f},LACED,0,1}}; // fingers laced: hoping, pleading
const Fingers LAID=fingers(.10f,.12f,.15f,.18f,.05f,V{.55f,-.30f,.78f},.12f);
const Arms HEARTS{Arm{{.150f,-.300f,.470f},{-.88f,.47f,.06f},{.06f,.10f,.99f},{.88f,-.58f,.05f},LAID,0,1},Arm{{.140f,-.315f,.408f},{-.80f,.60f,.05f},{.05f,.10f,.99f},{.88f,-.58f,.05f},LAID,0,1}}; // one hand on the heart, the other over it
const Arms BELLY{Arm{{-.30f,-.60f,.42f},{-.95f,.12f,-.22f},{-.16f,.20f,.96f},{.85f,-.50f,-.10f},fingers(.26f,.30f,.34f,.40f,.06f,V{.55f,-.40f,.70f})},Arm{{-.24f,-.72f,.36f},{-.95f,-.05f,-.22f},{-.16f,-.10f,.98f},{.85f,-.50f,-.10f},fingers(.26f,.30f,.34f,.40f,.06f,V{.55f,-.40f,.70f})}}; // holding the sides: laughing
const Arms SELFHUG{Arm{{-.42f,-.24f,.42f},{-.82f,.54f,-.18f},{-.14f,.20f,.97f},{.85f,-.60f,.10f},fingers(.26f,.30f,.34f,.40f,.06f,V{.50f,-.40f,.70f})},Arm{{-.36f,-.38f,.36f},{-.90f,.40f,-.12f},{-.10f,.10f,.99f},{.85f,-.60f,.10f},fingers(.26f,.30f,.34f,.40f,.06f,V{.50f,-.40f,.70f})}}; // arms round oneself
const Fingers RESTED=fingers(.30f,.34f,.38f,.44f,.02f,V{.45f,-.40f,.78f},.2f);
const Arms WAITING{Arm{{.150f,-.660f,.420f},{-.80f,-.50f,.32f},{.22f,.20f,.95f},{.86f,-.30f,-.42f},RESTED,0,1},Arm{{.130f,-.690f,.360f},{-.78f,-.55f,.28f},{.20f,.18f,.96f},{.86f,-.30f,-.42f},RESTED,0,1}}; // one hand laid over the other in front, like a butler
const Arm PAW{{-.02f,-.20f,.46f},{-.05f,-.62f,.60f},{.10f,.60f,.80f},{.75f,-.72f,-.10f},fingers(.62f,.68f,.74f,.80f,.02f,V{.3f,-.6f,.6f},.4f)};
const Arm HUG{{-.22f,-.16f,.40f},{-.92f,.38f,.10f},{.30f,.10f,.95f},{.85f,-.60f,.10f},FLAT};
const Arm BESIDE{{.80f,-.30f,.22f},{.92f,-.10f,.30f},{.05f,.96f,.05f},{.20f,-.60f,-.80f},OPEN};
const Arm HOLDUP{{.20f,-.04f,.62f},{-.55f,.10f,.80f},{.80f,.10f,.55f},{.60f,-.80f,.0f},GRIP};
const Arm TIP{{.18f,.44f,.42f},{-.30f,.60f,-.40f},{.60f,.20f,.70f},{.95f,-.30f,.05f},PINCH};
const Arm PRESENT{{.62f,-.12f,.52f},{.70f,.16f,.62f},{.06f,-.96f,.20f},{.30f,-.95f,-.20f},OPEN};   // here it is
const Arm PRESS{{-.02f,-.62f,.66f},{-.05f,-.30f,.92f},{.10f,.92f,.30f},{.80f,-.55f,-.10f},FLAT};   // down on a button
// Arms folded, the way people do it: one hand rests on the other upper arm, the other holds the elbow from below.
const Arm FOLD_OVER{{-.38f,-.38f,.46f},{-.88f,.36f,-.12f},{-.10f,.34f,.94f},{.85f,-.60f,.05f},fingers(.34f,.38f,.42f,.48f,.04f,V{.50f,-.40f,.70f})};
const Arm FOLD_UNDER{{-.32f,-.53f,.38f},{-.97f,-.02f,.10f},{.05f,-.50f,.86f},{.85f,-.62f,.05f},fingers(.42f,.46f,.50f,.56f,.02f,V{.40f,-.40f,.75f})};
const Arms FOLD{FOLD_OVER,FOLD_UNDER};
const Arm CUP{{.24f,.34f,.40f},{-.10f,.70f,.62f},{.70f,.10f,.30f},{.90f,-.40f,.05f},FLAT};          // a hand to the ear or the mouth
const Arm WHISPER{{-.40f,.05f,.50f},{-.34f,.92f,.16f},{.30f,-.10f,.94f},{.70f,-.70f,.10f},FLAT};    // the hand on our side of the mouth, for a word in the ear of whoever stands at the other side
const Arm HUSHED{{-.18f,.18f,.44f},{-.42f,.86f,.05f},{.20f,-.05f,.95f},{.90f,-.55f,.05f},POINT,1};  // a finger to the lips
const Arm TINY{{.04f,-.02f,.62f},{-.34f,.52f,.76f},{.45f,.30f,.80f},{.70f,-.75f,.05f},PINCH};       // this small
const Arm FRAME{{.16f,-.18f,.70f},{.04f,.92f,.35f},{.92f,.10f,.10f},{.60f,-.80f,0},FLAT};           // this wide: both palms in
const Arm SPECS{{.05f,.42f,.40f},{-.36f,.50f,-.10f},{.60f,.30f,.70f},{.95f,-.30f,.05f},PINCH};      // to the glasses
const Arm CARD{{.58f,.00f,.44f},{-.22f,.12f,.96f},{.96f,.08f,.20f},{.55f,-.82f,-.05f},GRIP};          // a card on show beside the face
const Arm CHESTED{{-.16f,-.30f,.66f},{-.90f,.38f,.12f},{.10f,.20f,.97f},{.90f,-.50f,.10f},FLAT};    // a hand on a broad chest
const Arm CUE{{.08f,-.50f,.62f},{-.30f,.30f,.90f},{.88f,.10f,.36f},{.70f,-.72f,-.10f},GRIP};         // both hands on a cue card at the chest

// ---------------------------------------------------------------- faces
struct Mood {
    float smile=.1f,cheek=.1f,frown=0,pout=0,wry=0,jaw=.02f;
    float inner=0,outer=0,knit=0,arch=0,squint=0,wide=0,droop=0;
};
const Mood CALM{};
const Mood DELIGHT{.70f,.62f,0,0,0,.08f,-.02f,.36f,0,0,.26f,.06f,0};
const Mood BEAM{.92f,.82f,0,0,0,.12f,.02f,.26f,0,0,.38f,0,0};
const Mood SLY{.30f,.26f,0,0,.17f,.02f,-.10f,.18f,.10f,.34f,.26f,0,.10f};
const Mood ARCH{.18f,.16f,0,0,.14f,.02f,-.20f,.34f,.04f,.36f,.10f,0,.14f};
const Mood SCOLD{.04f,.08f,.16f,0,0,.04f,-.24f,.10f,.42f,.10f,.18f,.05f,0};
const Mood HOPE{.56f,.50f,0,0,0,.05f,.20f,.36f,0,0,.10f,.10f,0};
const Mood PLEAD{.14f,.16f,.06f,.10f,0,.04f,.78f,.14f,.14f,0,0,.24f,0};
const Mood SHOCK{0,.02f,.10f,0,0,.34f,.48f,.62f,0,0,0,.52f,0};
const Mood WORRY{.02f,.04f,.22f,.06f,0,.03f,.62f,.02f,.26f,0,.06f,.10f,0};
const Mood SORROW{.02f,.02f,.30f,.06f,0,.02f,.66f,-.06f,.18f,0,.08f,0,.12f};
const Mood TENDER{.20f,.20f,0,0,0,.03f,.30f,.04f,0,0,.10f,0,.08f};
const Mood EARNEST{.10f,.12f,0,0,0,.03f,.16f,.06f,.10f,0,.06f,0,0};
const Mood SMUG{.34f,.30f,0,0,.12f,.02f,-.06f,.26f,0,.12f,.22f,0,.18f};

// ---------------------------------------------------------------- a whole stance
struct Stance {
    V hips{};                  // mm from standing: x to the actor's left, y up, z forwards
    float turn=0,tilt=0,tip=0; // pelvis: yaw, hip up on the left, tipped forwards
    float lean=0,bend=0,twist=0;   // spine: forwards, to the actor's left, turned left
    float chest=0;             // rib cage lifted
    V head{};                  // nod down, turn left, tilt left, radians
    float shrug[2]{};          // mm
    Arm arm[2]{};              // left, right
    V kick[2]{};               // a foot lifted off its step: mm from the hip joint's plumb line
    float kicked[2]{};         // how far the kick replaces the step
    Mood mood{};
    V look{};float looking=0;  // a point in the theatre the eyes hold, and how firmly
    struct Glance {V at;float hold,since;}; // the last few of those, oldest first: how long ago each was called for
    std::array<Glance,6> glance{};int glances=0;
    float open=1;              // how much of the lip-sync shows
};
enum PartBits {BODY=1,SPINE_=2,HEAD_=4,LEFT=8,RIGHT=16,FACE_=32,LOOK_=64,LEGS=128,VOICE_=256};

// A limb gathers speed, is fastest before half way, settles slowly, and goes a hair past the mark before it rests.
inline float settle(float u,float past){
    u=sat(u);
    float v=1-powf(1-u,1.35f),s=v*v*(3-2*v);
    return s+past*sinf(pi*u)*u*u*1.9f;
}
// w: the weight for each finger, index to little. A hand opens and closes as a fan, never as one piece.
inline Fingers blend(const Fingers& a,const Fingers& b,Q w){
    Fingers f;
    for(int i=0;i<4;i++)for(int j=0;j<3;j++)f.curl[i][j]=mix(a.curl[i][j],b.curl[i][j],w[i]);
    f.fan=mix(a.fan,b.fan,w[1]);f.thumb=mix(a.thumb,b.thumb,w[0]);f.hook=mix(a.hook,b.hook,w[0]);return f;
}
inline Fingers blend(const Fingers& a,const Fingers& b,float w){
    Fingers f;
    for(int i=0;i<4;i++)for(int j=0;j<3;j++)f.curl[i][j]=mix(a.curl[i][j],b.curl[i][j],w);
    f.fan=mix(a.fan,b.fan,w);f.thumb=mix(a.thumb,b.thumb,w);f.hook=mix(a.hook,b.hook,w);return f;
}
inline V swing(V a,V b,float w){
    // Travel on an arc round the shoulder, not through the body.
    float la=len(a),lb=len(b);
    V ua=unit(a),ub=unit(b);
    float c=std::clamp(dot(ua,ub),-1.f,1.f),ang=acosf(c);
    V d=ang<.02f?unit(mix(ua,ub,w)):(ang>3.08f?unit(mix(ua,ub,w)+Z*.4f*sinf(pi*w)):(sinf((1-w)*ang)*ua+sinf(w*ang)*ub)/sinf(ang));
    return unit(d)*mix(la,lb,w);
}
inline Mood blend(const Mood& a,const Mood& b,float w){
    Mood m;const float *p=&a.smile,*q=&b.smile;float *r=&m.smile;
    for(size_t i=0;i<sizeof(Mood)/4;i++)r[i]=mix(p[i],q[i],w);return m;
}

struct Cue {
    float t=0,dur=.5f,past=.05f;
    bool cut=false;     // takes the pose on the cut itself, with no blend (see Part::settleCuts)
    int parts=0;
    Stance to;
    Cue& arms(const Arms& a){to.arm[0]=a.l;to.arm[1]=a.r;parts|=LEFT|RIGHT;return *this;}
    Cue& left(const Arm& a){to.arm[0]=a;parts|=LEFT;return *this;}
    Cue& right(const Arm& a){to.arm[1]=a;parts|=RIGHT;return *this;}
    Cue& face(const Mood& m){to.mood=m;parts|=FACE_;return *this;}
    // Spine: forwards, to the actor's left, turned left (radians), rib cage lifted.
    Cue& spine(float lean,float bend=0,float twist=0,float chest=0){to.lean=lean;to.bend=bend;to.twist=twist;to.chest=chest;parts|=SPINE_;return *this;}
    Cue& hips(V o,float turn=0,float tilt=0,float tip=0){to.hips=o;to.turn=turn;to.tilt=tilt;to.tip=tip;parts|=BODY;return *this;}
    Cue& head(float nod,float turn=0,float tilt=0){to.head={nod,turn,tilt};parts|=HEAD_;return *this;}
    Cue& look(V p,float hold=1){to.look=p;to.looking=hold;parts|=LOOK_;return *this;}
    Cue& free(){to.looking=0;parts|=LOOK_;return *this;}
    Cue& kick(int side,V foot,float w=1){to.kick[side]=foot;to.kicked[side]=w;parts|=LEGS;return *this;}
    Cue& stand(){to.kicked[0]=to.kicked[1]=0;parts|=LEGS;return *this;}
    Cue& shoulders(float l,float r){to.shrug[0]=l;to.shrug[1]=r;parts|=BODY;return *this;}
    Cue& hush(float open){to.open=open;parts|=VOICE_;return *this;}
    Cue& over(float seconds,float overshoot=.05f){dur=seconds;past=overshoot;return *this;}
};

// A hand on something in the theatre: a crank, a lever, a rope. at(t) is the wrist's frame on the stage.
struct Hold {int side;float from,to;std::function<Frame(float)> at;Fingers f;float ease=.24f,leave=-1;float out()const{return leave<0?ease:leave;}}; // `leave`: a different ease for letting go
// The wrist that puts a fist round a bar at `o`: `thumb` runs along the bar, `reach` along the fingers.
inline Frame fist(V o,V thumb,V reach,int hand){
    Frame f=Frame::look(o,reach,cross(reach,unit(thumb)*(hand?1.f:-1.f)));
    f.o=o-f.dir({0,-31,82});return f;
}
// Where on the stage, millimetres, facing (0: the house), and how far of that is the walk turning the body the way it goes. keep: still where the mark before it was.
struct Mark {float t;V at;float yaw;float stride=0;bool keep=false;};
struct Ride {float from,to;std::function<V(float)> at;float yaw;std::function<float(float)> turn{};}; // carried along, or dancing round: a boat, a revolve, a waltz

struct Part {
    Role role;
    const Score* score;
    Pose rest;
    int voice=-1;
    float late=0;       // seconds behind the cue: a chorus is never one machine
    float sizeOf=1;     // how large this performer plays
    float seed=0;
    float yawOffset=0;
    P cadence{};        // seconds a step, and when the first falls: someone walking to their own time, not the music's
    float afoot=1;      // 0: carried along, on a boat or on somebody's shoulders
    vector<Cue> cues;
    vector<Mark> marks;
    vector<P> groove;   // time, how much of the beat is in the body
    vector<P> singing;  // time, voice index (a performer may take over another voice)
    vector<P> naps; // eyes closed from x to y, in seconds
    vector<Hold> holds;
    vector<Ride> rides;
    vector<float> cuts; // when a jump to a new mark happens: nothing about the body reaches across one
    float reach[2];
    std::shared_ptr<figure::Dresser> dresser=std::make_shared<figure::Dresser>(figure::Look::everyday(role));
    std::shared_ptr<std::map<string,std::shared_ptr<figure::Dresser>>> trunkful=std::make_shared<std::map<string,std::shared_ptr<figure::Dresser>>>(); // the clothes of each costume this part has worn
    mutable const figure::Skirt* skirt=nullptr; // what the hands have to stay clear of; set before each pose is asked for (company.hpp)
    figure::Dresser& wearing(const string& cut)const{auto& d=(*trunkful)[cut];if(!d)d=std::make_shared<figure::Dresser>(figure::Look::costume(role,cut));return *d;}
    Part(Role r,const Score& s,int v=-1,float seedling=0):role(r),score(&s),rest(fitting(r,true)),voice(v),seed(seedling){
        if(figure::on())rest=dresser->look.body.fit(rest);
        for(int i=0;i<2;i++){
            int u=i?UPPER_R:UPPER_L;
            reach[i]=len(rest.bone[u+1].o-rest.bone[u].o)+len(rest.bone[u+2].o-rest.bone[u+1].o);
        }
        marks.push_back({-100,{0,0,0},0});
        groove.push_back(P{0,0});
    }
    Cue& at(float t){cues.emplace_back();cues.back().t=t;return cues.back();}
    // Walk to a mark, arriving at t; the steps follow the beat.
    Part& go(float from,float to,V where,float yaw){
        Mark last=marks.back();
        if(from>last.t)marks.push_back({from,last.at,last.yaw,0,true});
        marks.push_back({to,where,yaw});return *this;
    }
    Part& place(float t,V where,float yaw=0){
        // A jump, for a cut.
        Mark last=marks.back();
        marks.push_back({t-.001f,last.at,last.yaw,0,true});marks.push_back({t,where,yaw});cuts.push_back(t);return *this;
    }
    // A pose cued a moment before a cut, with a blend of a tenth or less, is the pose the next shot opens on, whether or not the
    // performer also moves to a new mark there; the same goes for a hand that takes hold in no time. views: when the picture cuts.
    void settleCuts(const vector<float>& views){
        // Marks are written a frame or so before the picture cuts. Seen exactly on it, nobody ever jumps in the last frame of a shot.
        auto seen=[&](float& t){for(float v:views)if(fabsf(v-t)<.125f&&fabsf(v-t)>1e-5f){t=v;return;}};
        for(size_t i=0;i<marks.size();i++){auto it=std::find(cuts.begin(),cuts.end(),marks[i].t);if(it==cuts.end())continue;seen(marks[i].t);if(i&&marks[i-1].keep)marks[i-1].t=marks[i].t-.001f;}
        for(float& c:cuts)seen(c);
        for(auto& r:rides){seen(r.from);seen(r.to);}
        // A mark reached during a ride is never seen: the ride decides where they stand.
        for(auto& r:rides)for(auto& m:marks)if(!m.keep&&m.t>r.from+.13f&&m.t<r.to-.13f)fprintf(stderr,"a performer's mark at %.2f s is hidden by a ride from %.2f to %.2f s\n",m.t,r.from,r.to);
        // The songs are written picture by picture, not strictly in order of time.
        std::stable_sort(marks.begin(),marks.end(),[](auto& a,auto& b){return a.t<b.t;});
        for(size_t i=1;i<marks.size();i++)if(marks[i].keep){marks[i].at=marks[i-1].at;marks[i].yaw=marks[i-1].yaw;}
        std::sort(cuts.begin(),cuts.end());
        const vector<float> moved=cuts;
        auto next=[&](float t){
            float k=1e6f;for(float c:moved)if(c>t){k=c;break;}
            for(float c:views)if(c>t){k=std::min(k,c);break;}
            return k;
        };
        for(auto& c:cues)if(c.dur<.101f){
            float k=next(c.t);if(k>c.t+.95f)continue;
            c.t=k;c.cut=true;if(!std::binary_search(cuts.begin(),cuts.end(),k)){cuts.push_back(k);std::sort(cuts.begin(),cuts.end());}
        }
        for(auto& h:holds)for(float* end:{&h.from,&h.to}){if((end==&h.from?h.ease:h.out())>=.05f)continue;float k=next(*end-.02f);if(k<*end+(end==&h.from?.95f:.03f))*end=end==&h.from?k:k-h.out()-.001f;} // let go by the time the next picture shows
        std::stable_sort(cues.begin(),cues.end(),[](auto& a,auto& b){return a.t<b.t;});
    }
    P era(float t)const{P e{-1e3f,1e6f};for(float k:cuts){if(k<=t)e.x=std::max(e.x,k);else e.y=std::min(e.y,k);}return e;}
    // Where the walk is at t, seen from inside the shot that holds `now`.
    Mark within(P e,float t)const{return mark(std::clamp(t,e.x+.0005f,std::max(e.x+.0005f,e.y-.002f)));}
    Part& feel(float t,float amount){groove.push_back(P{t,amount});return *this;}

    Mark mark(float t)const{
        for(auto& r:rides)if(t>=r.from&&t<r.to)return {t,r.at(t),r.turn?r.turn(t):r.yaw};
        size_t i=0;while(i+1<marks.size()&&marks[i+1].t<=t)i++;
        if(i+1>=marks.size())return marks.back();
        const Mark&a=marks[i],&b=marks[i+1];
        if(b.t-a.t<.01f)return a;
        float d=b.t-a.t,u=sat((t-a.t)/d);
        // Get up to speed and slow down over a step, coast between.
        float k=std::min(.45f,.45f/d);
        float s=u<k?u*u/(2*k):u>1-k?(1-k)-sq(1-u)/(2*k):u-.5f*k;
        s/=(1-k);
        // The body turns into a walk and opens out to the house again as it arrives.
        V way=b.at-a.at;float base=mix(a.yaw,b.yaw,smooth(u)),far=hypotf(way.x,way.z);
        float want=std::clamp(atan2f(way.x,way.z),-1.2f,1.2f)-base;
        float turn=.78f*want*ss(260,900,far)*smooth(sat((t-a.t+.12f)/.5f))*smooth(sat((b.t-t+.05f)/.62f));
        return {t,mix(a.at,b.at,s),base+turn,turn};
    }
    static float track(const vector<P>& keys,float t){
        size_t i=0;while(i+1<keys.size()&&keys[i+1].x<=t)i++;
        if(i+1>=keys.size())return keys.back().y;
        return keys[i].y; // stepped; eased by the caller
    }
    float feel(float t)const{
        float v=groove[0].y;
        for(auto& g:groove)v=mix(v,g.y,ss(g.x-.35f,g.x+.35f,t));
        return v;
    }
    Stance stance(float t)const{
        Stance s;
        if(role==JUNE)s.mood.smile=.1f;
        const float now=t;t-=late;
        for(auto& c:cues){
            if(now<c.t-.4f||(c.cut&&now<c.t))continue;
            // Eyes, head, body, arm, hand, fingers: each a little after the one that leads it.
            // least: what a body needs for that much of a move, in seconds. Asked for less, it starts a little sooner and arrives a little later.
            auto w=[&](float delay,float stretch=1,float least=0){float d=std::max(c.dur*stretch,least);return c.cut?1.f:settle((t-c.t-delay+.55f*(d-c.dur*stretch))/d,c.past);};
            auto calm=[&](float delay){return c.cut?1.f:smooth(sat((t-c.t-delay)/c.dur));};
            if(c.parts&BODY){
                float k=w(0,1.1f,std::max(.034f*sqrtf(len(s.hips-c.to.hips)),.50f*sqrtf(fabsf(s.turn-c.to.turn)+fabsf(s.tip-c.to.tip))));
                s.hips=mix(s.hips,c.to.hips,k);s.turn=mix(s.turn,c.to.turn,k);s.tilt=mix(s.tilt,c.to.tilt,k);s.tip=mix(s.tip,c.to.tip,k);
                for(int i=0;i<2;i++)s.shrug[i]=mix(s.shrug[i],c.to.shrug[i],k);
            }
            if(c.parts&SPINE_){
                float k=w(.03f,1.05f,.66f*sqrtf(fabsf(s.lean-c.to.lean)+fabsf(s.bend-c.to.bend)+.5f*fabsf(s.twist-c.to.twist)));
                s.lean=mix(s.lean,c.to.lean,k);s.bend=mix(s.bend,c.to.bend,k);s.twist=mix(s.twist,c.to.twist,k);s.chest=mix(s.chest,c.to.chest,k);
            }
            if(c.parts&HEAD_)s.head=mix(s.head,c.to.head,w(-.04f,.85f,.44f*sqrtf(len(s.head-c.to.head))));
            if(c.parts&FACE_)s.mood=blend(s.mood,c.to.mood,c.cut?1.f:smooth(sat((t-c.t+.05f)/std::min(c.dur,.42f))));
            if(c.parts&LOOK_&&(c.cut||t>c.t-.12f)){
                s.looking=c.to.looking;if(s.looking>0)s.look=c.to.look;
                float since=c.cut?9.f:t-c.t+.12f;
                if(since>1.2f)s.glances=0;else if(s.glances==int(s.glance.size())){std::rotate(s.glance.begin(),s.glance.begin()+1,s.glance.end());s.glances--;}
                s.glance[s.glances++]={s.look,s.looking,since};
            }
            if(c.parts&LEGS)for(int i=0;i<2;i++){float k=w(0,1.12f);s.kick[i]=mix(s.kick[i],c.to.kick[i],s.kicked[i]<.01f?1:k);s.kicked[i]=sat(mix(s.kicked[i],c.to.kicked[i],k));}
            if(c.parts&VOICE_)s.open=mix(s.open,c.to.open,calm(0));
            for(int i=0;i<2;i++)if(c.parts&(i?RIGHT:LEFT)){
                Arm &a=s.arm[i];Arm b=c.to.arm[i];b.at.x-=b.meet*fabsf(rest.bone[CHEST].local(rest.bone[i?UPPER_R:UPPER_L].o).x)/reach[i];
                if(role==OKAFOR&&b.at.x<-.10f&&b.at.z<.52f)b.at.z+=mix(.03f,.125f,ss(-.30f,-.62f,b.at.y)); // his waist is fuller: hands laid on it need the room
                const float far=.36f*sqrtf(len(a.at-b.at)+.25f*len(a.back-b.back));
                a.at=swing(a.at,b.at,w(.05f,1,far));
                a.pole=unit(mix(a.pole,b.pole,w(.03f,1,far)));
                // The palm turns with the forearm, a little late.
                float k=sat(w(.07f,1.05f,far));
                Frame A=Frame::look({},a.point,a.back),B=Frame::look({},b.point,b.back);
                Frame m=shortTurn(A,B,k);a.point=m.z;a.back=m.y;
                a.f=blend(a.f,b.f,Q{sat(w(.075f)),sat(w(.09f)),sat(w(.108f)),sat(w(.126f))});
                a.lips=mix(a.lips,b.lips,sat(w(.05f,1,far)));a.meet=mix(a.meet,b.meet,sat(w(.05f,1,far)));
            }
        }
        return s;
    }

    // Nobody stands evenly on both feet for long: the weight goes from one leg to the other every few seconds (-1..1, + on the left).
    float weight(float t)const{
        auto on=[&](int n){Dice d{uint32_t(n*7349+int(seed*977)+53)};d();return ((n&1)?-1.f:1.f)*(.45f+.55f*d());};
        float x=t/4.1f+seed*.37f+9;int n=int(floorf(x));
        Dice d{uint32_t(n*3571+int(seed*613)+19)};d();
        return mix(on(n-1),on(n),smooth(sat((x-n-.45f*d())*4.1f/1.25f)));
    }
    // Which way a head goes for the things its eyes have been sent to: yaw and pitch from straight ahead, and how firmly held. The eyes get
    // there in a tenth of a second; the head sets off after them and takes longer the further it has to go.
    static V facing(const Stance& s,const Frame& home,const Frame& head,bool eyes){
        V now{};
        for(int i=0;i<s.glances;i++){
            auto& g=s.glance[i];V d=head.local(home.local(g.at));
            float round=atan2f(d.x,d.z);if(fabsf(round)>1.35f)round=std::copysign(1.35f*(pi-fabsf(round))/(pi-1.35f),round); // behind: no telling over which shoulder
            V to{round,std::clamp(atan2f(-d.y+(eyes?0:60),hypotf(d.x,d.z)),-.6f,.7f),g.hold};
            if(now.z<.01f&&g.hold>0&&eyes){now.x=to.x;now.y=to.y;}
            if(g.hold<=0){to.x=eyes?now.x:0;to.y=eyes?now.y:0;}
            float far=fabsf(to.x-now.x)+.5f*fabsf(to.y-now.y),k=i==0&&g.since>1.1f?1.f:eyes?smooth(sat(g.since/.11f)):settle((g.since-.05f)/(.34f+.42f*far),.02f);
            now=mix(now,to,k);
        }
        return now;
    }
    // How a loose hand trails its forearm: back as the arm sets off, on past it as the arm stops. Radians, in the chest's directions.
    V trail(float t,int i,V now)const{
        const float h=.05f;const P shot=era(t);
        auto at=[&](float u){return stance(std::max(u,shot.x+.0005f)).arm[i].at;};
        V a=at(t-h),b=at(t-2*h),v=(now-a)/h,w=(a-b)/h;
        V r=v*-.030f-(v-w)/h*.0085f;float l=len(r);
        return l>1e-4f?r*(.38f*tanhf(l/.38f)/l):V{};
    }

    // ------------------------------------------------------------ feet
    // Two steps to a beat pair, planted where the walk will carry the body. Standing still, nothing lifts.
    // They fall on the beat; a walk too fast for that takes two to a beat, or three, never a longer stride than the legs have.
    struct Feet {Frame foot[2];float lift[2]{};float moving=0;};
    mutable vector<float> steps; // when each step starts: even ones are the left foot's
    void tread()const{
        const float leg=len(rest.bone[THIGH_L].o-rest.bone[KNEE_L].o)+len(rest.bone[KNEE_L].o-rest.bone[FOOT_L].o),stride=.76f*leg;
        if(cadence.x>0){for(float t=cadence.y-20;t<score->duration+8;t+=cadence.x)steps.push_back(t);return;}
        const int last=int(score->beat(score->duration))+12;
        for(int b=-8;b<last;b++){
            const float a=score->time(b),z=score->time(b+1);float fast=0;
            for(int i=0;i<8;i++){float t=mix(a,z,(i+.5f)/8);P e=era(t);fast=std::max(fast,len(within(e,t+.06f).at-within(e,t-.06f).at)/.12f);}
            const int n=std::clamp(int(ceilf(fast*(z-a)/stride)),1,std::max(1,int((z-a)/.19f)));
            for(int i=0;i<n;i++)steps.push_back(mix(a,z,float(i)/n));
        }
    }
    // How many steps have been taken, with the part of the one under way after the point.
    float pace(float t)const{
        if(steps.empty())tread();
        int k=std::clamp(int(std::upper_bound(steps.begin(),steps.end(),t)-steps.begin())-1,2,int(steps.size())-4);
        return k+(t-steps[k])/(steps[k+1]-steps[k]);
    }
    Feet feet(float t,float hipHalf)const{
        Feet out;const P shot=era(t);
        const float f=pace(t);
        int k=int(floorf(f));
        for(int side=0;side<2;side++){
            // side 0 swings on even steps
            int last=((k&1)==side)?k:k-1;     // the swing under way, or the last one finished
            float u=f-last;                    // 0..1 swinging, 1..2 planted
            auto foothold=[&](int n){
                Mark m=within(shot,.5f*(steps[n+1]+steps[n+2]));
                Frame f=Frame{m.at}.turn(Y,m.yaw+yawOffset);
                float s=side?-1:1;
                Frame a=f.offset({s*(hipHalf+24),ankleHeight(role),side?-13.f:15.f});
                return a.turn(Y,s*.17f);
            };
            Frame a=foothold(last-2),b=foothold(last);
            float dist=len(b.o-a.o),turnBy=1-dot(a.z,b.z);
            float w=smooth(sat(u/.86f));
            Frame g=shortTurn(a,b,w);
            float high=std::min(74.f,dist*.23f+240*turnBy)*sinf(pi*sat(u/.86f));
            g.o.y+=high;
            // Heel first, toe last.
            float roll=sat(dist/360)*(.42f*bell((u-.16f)/.17f)-.30f*bell((u-.80f)/.13f));
            if(dot(b.o-a.o,b.z)<0)roll*=-.5f;
            out.foot[side]=g.turn(X,roll);
            out.lift[side]=high;
            out.moving=std::max(out.moving,sat(dist/200));
        }
        return out;
    }

    // ------------------------------------------------------------ the pose
    Pose pose(float t)const{
        Stance s=stance(t);
        Pose p=rest;
        p.visible=true;
        const float k=sizeOf;
        float b=score->beat(t-late*.6f),amount=feel(t);
        const P shot=era(t);
        Mark m=mark(t),ahead=within(shot,t+.12f),before=within(shot,t-.12f);
        V going=(ahead.at-before.at)/.24f; // mm per second
        going*=afoot;float speed=len(going),walking=sat(speed/420);
        // The beat: down on it, up between; the hips go side to side over two.
        float down=.5f+.5f*cosf(tau*b),side=sinf(pi*b),lag=sinf(pi*(b-.11f)),off=sinf(tau*(b-.14f));
        float br=sinf(t*1.55f+seed*2.1f),slow=sinf(t*.71f+seed*3.7f),slow2=sinf(t*.93f+1.1f+seed);
        Frame home=Frame{m.at}.turn(Y,m.yaw+yawOffset);
        // The walk: the left foot comes through on even steps, the shoulders and arms go against the hips and legs.
        const float going_=pace(t),ahead_=cosf(pi*(going_+.05f)),over=sinf(pi*going_); // ahead_: +1 when the left foot is behind
        const float still=(1-walking)*(1-.55f*sat(amount))*(1-sat(s.kicked[0]+s.kicked[1])),lean_=weight(t)*still;

        V hips=s.hips+V{amount*21*side*k*(1-.75f*walking)-walking*13*over+15*k*lean_+4*slow,-amount*13*down*k-2-walking*9*(.5f+.5f*cosf(tau*going_)),amount*3*off};
        float tilt=s.tilt+amount*.052f*side*k*(1-.75f*walking)-walking*.030f*over+.024f*lean_+.006f*slow,turnBy=s.turn+amount*.05f*lag*k*(1-.75f*walking)+walking*.085f*ahead_;
        Frame pelvis=studio::about(rest.bone[HIPS].o,Frame{}.turn(Y,turnBy).turn(X,s.tip).turn(Z,tilt));
        pelvis.o+=hips;
        studio::carry(p,pelvis,HIPS,WRIST_R);
        V localGo=home.local(home.o+going);
        float travel=std::clamp(localGo.z/2600,-.16f,.2f);
        auto bendAt=[&](int joint,int lo,Frame r){studio::carry(p,studio::about(p.bone[joint].o,r),lo,WRIST_R);};
        float lean=s.lean+travel+.012f*br+amount*.018f*off,bend=s.bend-tilt*.62f-amount*.018f*lag+.008f*slow2,twist=s.twist-m.stride*.22f-turnBy*.8f-walking*.075f*ahead_+.018f*lean_;
        for(auto [j,w]:{std::pair{SPINE,.42f},std::pair{CHEST,.58f}}){
            Frame c=p.bone[j];
            Frame r=Frame{}.turn(c.y,twist*w);
            r=r*Frame{}.turn(c.x,lean*w-(j==CHEST?s.chest*.35f:0)).turn(c.z,-bend*w);
            bendAt(j,j,r);
        }
        // Shoulders.
        Frame chest=p.bone[CHEST];
        for(int i=0;i<2;i++){
            float up=s.shrug[i]+2.2f*br+amount*4*(i?-lag:lag);
            Arm a=s.arm[i];
            // A raised arm lifts its shoulder.
            up+=34*ss(.05f,.95f,a.at.y);
            V d=chest.y*up+chest.z*(16*ss(.35f,.95f,a.at.z))+chest.x*((i?1:-1)*20*ss(.1f,-.4f,a.at.x)-(i?1:-1)*14*ss(.2f,.95f,a.at.y));
            int u=i?UPPER_R:UPPER_L;
            for(int j=u-1;j<=u+2;j++)p.bone[j].o+=d;
            for(auto& digit:p.finger[i])for(auto& q:digit)q.xyz+=d;
        }
        // Head: keep it level, then the acting, then the beat.
        {
            Frame &neck=p.bone[NECK],&head=p.bone[HEAD];
            Frame level=Frame{}.turn(neck.z,(bend+tilt)*.55f).turn(neck.x,-lean*.72f);
            for(int j:{NECK,HEAD}){Frame r=studio::about(neck.o,level);p.bone[j]=r*p.bone[j];}
            const V to=facing(s,home,p.bone[HEAD],false);
            V h=s.head+V{amount*.036f*off+.012f*slow,.02f*slow2-m.stride*.42f*(1-to.z),.018f*slow-amount*.03f*lag};
            // The head goes most of the way to what the eyes hold.
            h.y+=.62f*to.x*to.z;h.x+=.5f*to.y*to.z;
            Frame n=Frame{}.turn(neck.y,h.y*.4f).turn(neck.x,h.x*.38f).turn(neck.z,-h.z*.4f);
            Frame r=studio::about(neck.o,n);neck=r*neck;head=r*head;
            head=head.turn(Y,h.y*.6f).turn(X,h.x*.62f).turn(Z,-h.z*.6f);
        }
        // Arms.
        chest=p.bone[CHEST];
        Frame wrist_[2];Fingers held_[2];
        for(int i=0;i<2;i++){
            const Arm& a=s.arm[i];
            float sx=i?-1:1;
            auto out=[&](V v){return chest.dir({sx*v.x,v.y,v.z});};
            V shoulder=p.bone[i?UPPER_R:UPPER_L].o;
            V drift=V{.010f*slow+amount*.014f*side*sx,.012f*br+amount*.016f*off,.010f*slow2+amount*.012f*lag*sx};
            // Swing with the walk, opposite the leg.
            float low=ss(-.45f,-.85f,a.at.y);
            float fore=(i?-1:1)*ahead_;
            drift+=walking*low*V{-.035f*fore,.030f*std::max(0.f,fore),.19f*fore+.02f};
            V at=a.at+drift;
            if(len(at)>.985f)at=unit(at)*.985f;
            V after=trail(t,i,a.at);
            Frame goal=Frame::look(shoulder+out(at)*reach[i],out(unit(unit(a.point)+after)),out(a.back));
            Fingers grip=a.f;
            for(auto& h:holds)if(h.side==i&&t>h.from-h.ease&&t<h.to+h.out()){
                float w=smooth(sat((t-h.from+h.ease)/h.ease))*smooth(sat((h.to+h.out()-t)/h.out()));
                Frame world=h.at(t),mine;
                auto turned=[&](V v){return V{dot(home.x,v),dot(home.y,v),dot(home.z,v)};};
                mine.o=home.local(world.o);mine.x=turned(world.x);mine.y=turned(world.y);mine.z=turned(world.z);
                goal=shortTurn(goal,mine,w);grip=blend(grip,h.f,w);
                V d=goal.o-shoulder;float far=len(d)/reach[i];if(far>.985f)goal.o=shoulder+d*(.985f/far);
            }
            if(skirt&&skirt->any){
                // A hand hangs outside a full skirt and lies along it.
                V hub=p.bone[HIPS].o,fz=p.bone[HIPS].z;Frame fall=Frame{hub}.turn(Y,atan2f(fz.x,fz.z));
                auto need=[&](V w){V q=fall.local(w);float d=skirt->at(q)+26*k-hypotf(q.x,q.z);return .5f*(d+sqrtf(d*d+300));};
                V q=fall.local(goal.o);V away=fall.dir(unit(V{q.x+sx*40,0,q.z}));
                float wrist=need(goal.o),tip=need(goal.o+goal.z*(150*k));
                goal.o+=away*wrist;
                float open=std::clamp((tip-wrist)/(150*k),0.f,.75f);
                if(open>.01f){V to=unit(goal.z+away*open);goal=Frame::look(goal.o,to,goal.y);}
                V d=goal.o-shoulder;float far=len(d)/reach[i];if(far>.985f)goal.o=shoulder+d*(.985f/far);
            }
            Gesture g(p,i);
            g.solve(goal,1,out(a.pole));
            g.wrist.x=goal.x;g.wrist.y=goal.y;g.wrist.z=goal.z;
            hand(p,i,grip);
            if(a.lips>.001f){
                // Under the nose, a finger's thickness in front of the mouth. Everybody's face has its mouth somewhere else.
                static const float mouth[4]={Head(JUNE).mouthY,Head(FELIX).mouthY,Head(OKAFOR).mouthY,Head(ADA).mouthY};
                const V spot=p.skull(role).at({0,mouth[role]+HUSH_UP,HUSH_OUT});
                for(int n=0;n<2;n++){
                    goal.o+=(spot-p.finger[i][0][3].xyz)*a.lips;
                    g.solve(goal,1,out(a.pole));
                    g.wrist.x=goal.x;g.wrist.y=goal.y;g.wrist.z=goal.z;
                    hand(p,i,grip);
                }
            }
            wrist_[i]=goal;held_[i]=grip;
        }
        // Hands that touch keep their places to each other exactly; breath and the lag of each arm move them together.
        if(const float meet=std::min(s.arm[0].meet,s.arm[1].meet);meet>.001f){
            const float w=smooth(meet);V want[2];
            for(int i=0;i<2;i++){const Arm& a=s.arm[i];const float sx=i?-1:1,half_=fabsf(rest.bone[CHEST].local(rest.bone[i?UPPER_R:UPPER_L].o).x);want[i]=V{sx*(a.at.x*reach[i]+half_),a.at.y*reach[i],a.at.z*reach[i]};}
            const V off=(chest.dir(want[1]-want[0])-(wrist_[1].o-wrist_[0].o))*(.5f*w);
            for(int i=0;i<2;i++){
                const Arm& a=s.arm[i];const float sx=i?-1:1;Frame goal=wrist_[i];goal.o+=i?off:-off;
                const Frame still=Frame::look(goal.o,chest.dir({sx*a.point.x,a.point.y,a.point.z}),chest.dir({sx*a.back.x,a.back.y,a.back.z}));goal=shortTurn(goal,still,w); // and the fingers do not trail
                Gesture g(p,i);g.solve(goal,1,chest.dir({sx*a.pole.x,a.pole.y,a.pole.z}));
                g.wrist.x=goal.x;g.wrist.y=goal.y;g.wrist.z=goal.z;hand(p,i,held_[i]);
            }
        }
        // Legs.
        studio::carry(p,home,HIPS,WRIST_R);
        float half=fabsf(rest.bone[THIGH_L].o.x);
        Feet f=feet(t,half);
        for(int i=0;i<2;i++){
            int h=i?THIGH_R:THIGH_L;
            // The hip joints ride on the pelvis.
            V local=rest.bone[HIPS].local(rest.bone[h].o);
            p.bone[h].o=p.bone[HIPS].at(local);
            Frame goal=f.foot[i];
            if(s.kicked[i]>.001f){
                float sx=i?-1:1;
                Frame up=home;up.o=p.bone[h].o+home.dir({sx*s.kick[i].x,s.kick[i].y,s.kick[i].z});
                float high=sat((s.kick[i].y+700)/700);
                up=up.turn(X,-1.1f*high);
                goal=shortTurn(goal,up,s.kicked[i]);
            }
            p.bone[h+2]=goal;
        }
        // Drop the pelvis until both legs reach.
        float leg[2];for(int i=0;i<2;i++){int h=i?THIGH_R:THIGH_L;leg[i]=len(rest.bone[h].o-rest.bone[h+1].o)+len(rest.bone[h+1].o-rest.bone[h+2].o)-1.5f;}
        for(int n=0;n<3;n++)for(int i=0;i<2;i++){
            int h=i?THIGH_R:THIGH_L;
            V d=p.bone[h].o-p.bone[h+2].o;
            float flat=d.x*d.x+d.z*d.z;
            float y=root(sq(leg[i])-flat),low=d.y-y;
            float drop=(n?std::max(0.f,low):.5f*(low+sqrtf(low*low+sq(22.f))))*(1-sat(s.kicked[i])); // a leg in the air pulls nobody down
            Frame lower;lower.o={0,-drop,0};
            studio::carry(p,lower,HIPS,WRIST_R);
            p.bone[THIGH_L].o.y-=drop;p.bone[THIGH_R].o.y-=drop;
        }
        for(int i=0;i<2;i++){
            int h=i?THIGH_R:THIGH_L;
            Frame &hip=p.bone[h],&knee=p.bone[h+1],&foot=p.bone[h+2];
            float a=len(rest.bone[h].o-rest.bone[h+1].o),c=len(rest.bone[h+1].o-rest.bone[h+2].o);
            V d=foot.o-hip.o;float l=std::clamp(len(d),fabsf(a-c)+4,a+c-1);
            V axis=unit(d);
            if(len(d)>l)foot.o=hip.o+axis*l;
            float along=(a*a-c*c+l*l)/(2*l);
            V pole=unit(p.bone[HIPS].z+foot.z*.8f+p.bone[HIPS].x*((i?-1:1)*.14f));
            pole=unit(pole-axis*dot(axis,pole),p.bone[HIPS].z);
            V k0=hip.o+axis*along+pole*root(a*a-along*along);
            hip=Frame::look(hip.o,pole,hip.o-k0);
            knee=Frame::look(k0,pole,k0-foot.o);
        }
        face(p,s,t,home);
        return p;
    }
    void hand(Pose& p,int i,const Fingers& f)const{
        Gesture g(p,i);
        float s=i?1:-1; // the index finger's side in the wrist's frame
        const Frame& r=rest.bone[i?WRIST_R:WRIST_L];
        for(int d=0;d<5;d++){
            V q[4];float l[3];
            for(int j=0;j<4;j++)q[j]=r.local(rest.finger[i][d][j].xyz);
            for(int j=0;j<3;j++)l[j]=len(q[j+1]-q[j]);
            V at=q[0];
            if(d<4){
                float spread=s*(1.35f-d)*(.05f+f.fan);
                float bend=0;V side=rot(X,Y,spread);
                for(int j=0;j<3;j++){
                    bend+=f.curl[d][j];
                    V dir=rot(rot(Z,X,bend),Y,spread);
                    // Fingers close towards the heel of the hand, not straight down.
                    dir=unit(dir-side*(s*(1.35f-d)*.05f*bend));
                    at+=dir*l[j];q[j+1]=at;
                }
            }else{
                V dir=unit(V{f.thumb.x*s,f.thumb.y,f.thumb.z});
                V hinge=unit(cross(dir,V{-s*.9f,-.35f,.25f}),X);
                float bend=0;
                for(int j=0;j<3;j++){
                    V e=rot(dir,hinge,bend);
                    at+=e*l[j];q[j+1]=at;bend+=f.hook*(j?.9f:.7f);
                }
            }
            for(int j=0;j<4;j++)g.finger[d][j].xyz=g.wrist.at(q[j]);
        }
    }
    void face(Pose& p,const Stance& s,float t,const Frame& home)const{
        auto& e=p.e;e={};
        const Mood& m=s.mood;
        int v=voice;
        for(auto& k:singing)if(t>=k.x)v=int(k.y);
        Lips l=score->mouth(v,t-late*.35f);
        float on=l.on*s.open;
        auto lip=[&](int i){return l.c[i]*s.open;};
        e.jaw=std::max(m.jaw*(1-on),lip(0));e.close=lip(1);e.press=lip(2);e.pucker=std::min(.95f,lip(3));e.funnel=std::min(.95f,lip(4));e.tuck=lip(5);
        e.stretch=lip(6);e.lift=lip(7);e.lower=lip(8);e.side=lip(9);e.tongue=lip(10);e.th=lip(11);
        float shut=sat(std::max({e.close,e.press,e.tuck})),round=sat(e.pucker+.6f*e.funnel);
        float corners=(1-.86f*shut)*(1-.55f*round);
        e.smile=m.smile*(1-.34f*on)*corners;e.wry=m.wry*corners;e.frown=m.frown*(1-.45f*on)*corners;e.pout=m.pout*(1-on);
        e.cheek=m.cheek*(1-.2f*on)*corners;
        // The brows ride the loud syllables.
        float push=on*sat(lip(0)*1.3f-.3f);
        e.inner=m.inner+.05f*push;e.outer=m.outer+.14f*push;e.knit=m.knit;e.arch=m.arch;
        e.squint=m.squint;e.wide=m.wide+.07f*push;e.droop=m.droop;
        // Blinks, a few seconds apart, never two performers together.
        float x=t*.31f+seed*1.7f+17;int n=int(floorf(x));
        for(int j=n-1;j<=n+1;j++){
            Dice d{uint32_t(j*7919+int(seed*131)+91)};d();
            float hit=(j+.15f+.7f*d()-seed*1.7f-17)/.31f,f=t-hit;
            e.blink=std::max(e.blink,bump(-.075f,-.012f,.02f,.13f,f));
        }
        for(auto& n:naps)e.blink=std::max(e.blink,ss(n.x,n.x+.38f,t)*(1-ss(n.y,n.y+.3f,t)));
        // The eyes are on it before the head is, and stay on it while the head catches up.
        const Frame& skull=p.bone[HEAD];
        Frame level=home;level.o=skull.at({0,70,50});
        V gaze=facing(s,Frame{},level,true),target=s.looking>.02f?s.look:p.skull(role).at({0,-20,4000});
        V aim=level.dir({sinf(gaze.x)*cosf(gaze.y),-sinf(gaze.y),cosf(gaze.x)*cosf(gaze.y)}),dir={dot(skull.x,aim),dot(skull.y,aim),dot(skull.z,aim)};
        float dx=atan2f(dir.x,dir.z),dy=atan2f(dir.y,hypotf(dir.x,dir.z));
        float dart=.018f*sinf(floorf(t*1.7f+seed)*12.9f);
        e.gazeX=.345f*tanhf(dx/.37f)*gaze.z+dart;e.gazeY=std::clamp(.36f*tanhf(dy/.435f)*gaze.z+.6f*dart,-.27f,.22f);
        p.convergence=.5f;p.pupil=.53f;p.fixation=target;
        float b=score->beat(t);
        p.fringe=V{1.6f*sinf(pi*(b-.3f))*feel(t),0,0};p.knot=p.fringe*.6f;
    }
};
} // namespace jf::numbers
