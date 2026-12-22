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
};
struct Arms {Arm l,r;Arms(){}Arms(Arm both):l(both),r(both){}Arms(Arm a,Arm b):l(a),r(b){}};
inline Arm with(Arm a,const Fingers& f){a.f=f;return a;}

// ---------------------------------------------------------------- the pose library
const Arm DOWN{};
const Arm WELCOME{{.74f,-.02f,.46f},{.78f,.30f,.45f},{.10f,-.92f,.30f},{.30f,-.95f,-.30f},OPEN};
const Arm OFFER{{.30f,-.34f,.66f},{.35f,.12f,.93f},{.05f,-1,.12f},{.35f,-.95f,-.20f},OPEN};
const Arm ALOFT{{.52f,.76f,.26f},{.42f,.88f,.12f},{.30f,-.10f,-.95f},{.90f,.05f,-.40f},SPRAY};
const Arm VEE{{.70f,.58f,.24f},{.66f,.74f,.10f},{.20f,-.10f,-.97f},{.60f,-.20f,-.70f},SPRAY};
const Arm HIP{{.30f,-.68f,.10f},{-.62f,-.42f,.62f},{.42f,.62f,.66f},{1,-.05f,-.42f},fingers(.5f,.62f,.7f,.8f,.04f,V{.5f,-.3f,-.4f})};
const Arm AHEAD{{.12f,.02f,.90f},{0,.06f,1},{.12f,1,0},{.55f,-.80f,-.1f},POINT};
const Arm WAG{{.34f,-.10f,.58f},{-.05f,.98f,.16f},{.10f,.10f,-1},{.55f,-.85f,.05f},POINT};
const Arm HEART{{-.26f,-.26f,.42f},{-.94f,.30f,.05f},{.05f,.10f,1},{.90f,-.55f,.10f},FLAT};
const Arm STOPIT{{.22f,.02f,.78f},{.02f,.98f,.12f},{0,.12f,-1},{.60f,-.80f,0},FLAT};
const Arm SHRUG{{.52f,-.42f,.42f},{.78f,.22f,.56f},{.08f,-.98f,.16f},{.05f,-.82f,-.62f},OPEN};
const Arm CLASP{{-.24f,-.38f,.56f},{-.62f,.62f,.42f},{.42f,.10f,.86f},{.80f,-.62f,-.05f},fingers(.55f,.6f,.66f,.72f,0,V{.2f,-.5f,.8f})};
const Arm PAW{{-.02f,-.20f,.46f},{-.05f,-.62f,.60f},{.10f,.60f,.80f},{.75f,-.72f,-.10f},fingers(.62f,.68f,.74f,.80f,.02f,V{.3f,-.6f,.6f},.4f)};
const Arm HUG{{-.22f,-.16f,.40f},{-.92f,.38f,.10f},{.30f,.10f,.95f},{.85f,-.60f,.10f},FLAT};
const Arm BESIDE{{.80f,-.30f,.22f},{.92f,-.10f,.30f},{.05f,.96f,.05f},{.20f,-.60f,-.80f},OPEN};
const Arm HOLDUP{{.20f,-.04f,.62f},{-.55f,.10f,.80f},{.80f,.10f,.55f},{.60f,-.80f,.0f},GRIP};
const Arm TIP{{.18f,.44f,.42f},{-.30f,.60f,-.40f},{.60f,.20f,.70f},{.95f,-.30f,.05f},PINCH};
const Arm PRESENT{{.62f,-.12f,.52f},{.70f,.16f,.62f},{.06f,-.96f,.20f},{.30f,-.95f,-.20f},OPEN};   // here it is
const Arm PRESS{{-.02f,-.62f,.66f},{-.05f,-.30f,.92f},{.10f,.92f,.30f},{.80f,-.55f,-.10f},FLAT};   // down on a button
const Arm FOLD{{-.34f,-.46f,.40f},{-.96f,.12f,.22f},{.16f,.52f,.82f},{.85f,-.62f,.05f},fingers(.4f,.46f,.5f,.56f,.02f,V{.3f,-.4f,.8f})}; // arms folded
const Arm CUP{{.24f,.34f,.40f},{-.10f,.70f,.62f},{.70f,.10f,.30f},{.90f,-.40f,.05f},FLAT};          // a hand to the ear or the mouth
const Arm HUSHED{{-.18f,.18f,.44f},{-.42f,.86f,.05f},{.20f,-.05f,.95f},{.90f,-.55f,.05f},POINT};    // a finger to the lips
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
    float open=1;              // how much of the lip-sync shows
};
enum PartBits {BODY=1,SPINE_=2,HEAD_=4,LEFT=8,RIGHT=16,FACE_=32,LOOK_=64,LEGS=128,VOICE_=256};

// Out quickly, settle slowly, a hair past the mark before it rests.
inline float settle(float u,float past){
    u=sat(u);
    float s=1-powf(1-u,2.6f)*(1+1.6f*u);
    return s+past*sinf(pi*u)*u*u*1.9f;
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
struct Hold {int side;float from,to;std::function<Frame(float)> at;Fingers f;float ease=.24f;};
// The wrist that puts a fist round a bar at `o`: `thumb` runs along the bar, `reach` along the fingers.
inline Frame fist(V o,V thumb,V reach,int hand){
    Frame f=Frame::look(o,reach,cross(reach,unit(thumb)*(hand?1.f:-1.f)));
    f.o=o-f.dir({0,-31,82});return f;
}
struct Mark {float t;V at;float yaw;float stride=0;}; // where on the stage, millimetres, facing (0: the house), and how far of that is the walk turning the body the way it goes

struct Part {
    Role role;
    const Score* score;
    Pose rest;
    int voice=-1;
    float late=0;       // seconds behind the cue: a chorus is never one machine
    float sizeOf=1;     // how large this performer plays
    float seed=0;
    float yawOffset=0;
    vector<Cue> cues;
    vector<Mark> marks;
    vector<P> groove;   // time, how much of the beat is in the body
    vector<P> singing;  // time, voice index (a performer may take over another voice)
    vector<P> naps; // eyes closed from x to y, in seconds
    vector<Hold> holds;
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
        if(from>last.t)marks.push_back({from,last.at,last.yaw});
        marks.push_back({to,where,yaw});return *this;
    }
    Part& place(float t,V where,float yaw=0){
        // A jump, for a cut.
        Mark last=marks.back();
        marks.push_back({t-.001f,last.at,last.yaw});marks.push_back({t,where,yaw});cuts.push_back(t);return *this;
    }
    // A pose cued a moment before a cut, with a blend of a tenth or less, is the pose the next shot opens on.
    void settleCuts(){
        for(auto& c:cues)if(c.dur<.101f)for(float k:cuts)if(k>c.t&&k<=c.t+.95f){c.t=k;c.cut=true;break;}
        std::stable_sort(cues.begin(),cues.end(),[](auto& a,auto& b){return a.t<b.t;});
    }
    P era(float t)const{P e{-1e3f,1e6f};for(float k:cuts){if(k<=t)e.x=std::max(e.x,k);else e.y=std::min(e.y,k);}return e;}
    // Where the walk is at t, seen from inside the shot that holds `now`.
    Mark within(P e,float t)const{return mark(std::clamp(t,e.x+.0005f,std::max(e.x+.0005f,e.y-.002f)));}
    Part& feel(float t,float amount){groove.push_back(P{t,amount});return *this;}

    Mark mark(float t)const{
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
            auto w=[&](float delay,float stretch=1){return c.cut?1.f:settle((t-c.t-delay)/(c.dur*stretch),c.past);};
            auto calm=[&](float delay){return c.cut?1.f:smooth(sat((t-c.t-delay)/c.dur));};
            if(c.parts&BODY){
                float k=w(0,1.1f);
                s.hips=mix(s.hips,c.to.hips,k);s.turn=mix(s.turn,c.to.turn,k);s.tilt=mix(s.tilt,c.to.tilt,k);s.tip=mix(s.tip,c.to.tip,k);
                for(int i=0;i<2;i++)s.shrug[i]=mix(s.shrug[i],c.to.shrug[i],k);
            }
            if(c.parts&SPINE_){
                float k=w(.03f,1.05f);
                s.lean=mix(s.lean,c.to.lean,k);s.bend=mix(s.bend,c.to.bend,k);s.twist=mix(s.twist,c.to.twist,k);s.chest=mix(s.chest,c.to.chest,k);
            }
            if(c.parts&HEAD_)s.head=mix(s.head,c.to.head,w(-.04f,.85f));
            if(c.parts&FACE_)s.mood=blend(s.mood,c.to.mood,c.cut?1.f:smooth(sat((t-c.t+.05f)/std::min(c.dur,.42f))));
            if(c.parts&LOOK_){float k=c.cut?1.f:smooth(sat((t-c.t+.08f)/.2f));s.look=s.looking<.01f?c.to.look:mix(s.look,c.to.look,k);s.looking=mix(s.looking,c.to.looking,k);}
            if(c.parts&LEGS)for(int i=0;i<2;i++){float k=w(0,.9f);s.kick[i]=mix(s.kick[i],c.to.kick[i],s.kicked[i]<.01f?1:k);s.kicked[i]=sat(mix(s.kicked[i],c.to.kicked[i],k));}
            if(c.parts&VOICE_)s.open=mix(s.open,c.to.open,calm(0));
            for(int i=0;i<2;i++)if(c.parts&(i?RIGHT:LEFT)){
                Arm &a=s.arm[i];const Arm& b=c.to.arm[i];
                a.at=swing(a.at,b.at,w(.05f));
                a.pole=unit(mix(a.pole,b.pole,w(.03f)));
                // The palm turns with the forearm, a little late.
                float k=sat(w(.07f,1.05f));
                Frame A=Frame::look({},a.point,a.back),B=Frame::look({},b.point,b.back);
                Frame m=shortTurn(A,B,k);a.point=m.z;a.back=m.y;
                a.f=blend(a.f,b.f,sat(w(.10f)));
            }
        }
        return s;
    }

    // ------------------------------------------------------------ feet
    // Two steps to a beat pair, planted where the walk will carry the body. Standing still, nothing lifts.
    struct Feet {Frame foot[2];float lift[2]{};float moving=0;};
    Feet feet(float t,float beatLen,float hipHalf)const{
        Feet out;const P shot=era(t);
        float step=beatLen,f=t/step;
        int k=int(floorf(f));
        for(int side=0;side<2;side++){
            // side 0 swings on even steps
            int last=((k&1)==side)?k:k-1;     // the swing under way, or the last one finished
            float u=f-last;                    // 0..1 swinging, 1..2 planted
            auto foothold=[&](int n){
                Mark m=within(shot,(n+1.5f)*step);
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
        float beatLen=60/score->bpm;
        const P shot=era(t);
        Mark m=mark(t),ahead=within(shot,t+.12f),before=within(shot,t-.12f);
        V going=(ahead.at-before.at)/.24f; // mm per second
        float speed=len(going),walking=sat(speed/420);
        // The beat: down on it, up between; the hips go side to side over two.
        float down=.5f+.5f*cosf(tau*b),side=sinf(pi*b),lag=sinf(pi*(b-.11f)),off=sinf(tau*(b-.14f));
        float br=sinf(t*1.55f+seed*2.1f),slow=sinf(t*.71f+seed*3.7f),slow2=sinf(t*.93f+1.1f+seed);
        Frame home=Frame{m.at}.turn(Y,m.yaw+yawOffset);

        V hips=s.hips+V{amount*21*side*k+6*slow,-amount*13*down*k-2-walking*9*(.5f+.5f*cosf(tau*t/beatLen)),amount*3*off};
        float tilt=s.tilt+amount*.052f*side*k+.010f*slow,turnBy=s.turn+amount*.05f*lag*k;
        Frame pelvis=studio::about(rest.bone[HIPS].o,Frame{}.turn(Y,turnBy).turn(X,s.tip).turn(Z,tilt));
        pelvis.o+=hips;
        studio::carry(p,pelvis,HIPS,WRIST_R);
        V localGo=home.local(home.o+going);
        float travel=std::clamp(localGo.z/2600,-.16f,.2f);
        auto bendAt=[&](int joint,int lo,Frame r){studio::carry(p,studio::about(p.bone[joint].o,r),lo,WRIST_R);};
        float lean=s.lean+travel+.012f*br+amount*.018f*off,bend=s.bend-tilt*.62f-amount*.018f*lag+.008f*slow2,twist=s.twist-m.stride*.22f-turnBy*.8f+walking*.07f*sinf(pi*t/beatLen);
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
            V h=s.head+V{amount*.036f*off+.012f*slow,.02f*slow2-m.stride*.42f*(1-s.looking),.018f*slow-amount*.03f*lag};
            if(s.looking>0){
                // The head goes most of the way to what the eyes hold.
                V dir=p.bone[HEAD].local(s.look);
                float yaw=std::clamp(atan2f(dir.x,dir.z),-1.1f,1.1f),pitch=std::clamp(atan2f(-dir.y+60,hypotf(dir.x,dir.z)),-.5f,.6f);
                h.y+=s.looking*.62f*yaw;h.x+=s.looking*.5f*pitch;
            }
            Frame n=Frame{}.turn(neck.y,h.y*.4f).turn(neck.x,h.x*.38f).turn(neck.z,-h.z*.4f);
            Frame r=studio::about(neck.o,n);neck=r*neck;head=r*head;
            head=head.turn(Y,h.y*.6f).turn(X,h.x*.62f).turn(Z,-h.z*.6f);
        }
        // Arms.
        chest=p.bone[CHEST];
        for(int i=0;i<2;i++){
            const Arm& a=s.arm[i];
            float sx=i?-1:1;
            auto out=[&](V v){return chest.dir({sx*v.x,v.y,v.z});};
            V shoulder=p.bone[i?UPPER_R:UPPER_L].o;
            V drift=V{.010f*slow+amount*.014f*side*sx,.012f*br+amount*.016f*off,.010f*slow2+amount*.012f*lag*sx};
            // Swing with the walk, opposite the leg.
            float low=ss(-.45f,-.85f,a.at.y);
            drift.z+=walking*low*.17f*sinf(pi*t/beatLen+(i?pi:0));
            V at=a.at+drift;
            if(len(at)>.985f)at=unit(at)*.985f;
            Frame goal=Frame::look(shoulder+out(at)*reach[i],out(a.point),out(a.back));
            Fingers grip=a.f;
            for(auto& h:holds)if(h.side==i&&t>h.from-h.ease&&t<h.to+h.ease){
                float w=smooth(sat((t-h.from+h.ease)/h.ease))*smooth(sat((h.to+h.ease-t)/h.ease));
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
        }
        // Legs.
        studio::carry(p,home,HIPS,WRIST_R);
        float half=fabsf(rest.bone[THIGH_L].o.x);
        Feet f=feet(t,beatLen,half);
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
            if(len(d)<=leg[i]||s.kicked[i]>.5f)continue;
            float flat=d.x*d.x+d.z*d.z;
            float y=root(sq(leg[i])-flat);
            float drop=d.y-y;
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
        face(p,s,t);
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
    void face(Pose& p,const Stance& s,float t)const{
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
        Frame head=p.bone[HEAD];
        V target=s.looking>.02f?s.look:p.skull(role).at({0,-20,4000});
        V dir=head.local(target)-V{0,70,50};
        float dx=atan2f(dir.x,dir.z),dy=atan2f(dir.y,hypotf(dir.x,dir.z));
        float dart=.018f*sinf(floorf(t*1.7f+seed)*12.9f);
        e.gazeX=.345f*tanhf(dx/.37f)*s.looking+dart;e.gazeY=std::clamp(.36f*tanhf(dy/.435f)*s.looking+.6f*dart,-.27f,.22f);
        p.convergence=.5f;p.pupil=.53f;p.fixation=target;
        float b=score->beat(t);
        p.fringe=V{1.6f*sinf(pi*(b-.3f))*feel(t),0,0};p.knot=p.fringe*.6f;
    }
};
} // namespace jf::numbers
