#pragma once
#include "gesture.hpp"
#include "hands.hpp"
#include "keyboard.hpp"

namespace jf {
// The far hand of the leaning rest used to turn up into the laptop. Find
// the hold in the source wrist axes, before the screen collision pass.
// Give it a support in the set. Work on intervals, so neither a passing
// hand nor a single noisy frame can trigger a change of business.
namespace tableActing {
enum Support { EDGE, KEYS, PAD, CUP };
inline constexpr V teaMark={-405,630,-233};

// Keep the two kinds of index contact through the broad arm filters.
// A key has a downstroke. On the trackpad the return travels in air.
struct Touch {
    float weight=0;
    float x=0;      // key in the frame of the laptop, zero on the pad
    float drop=0;
};

inline Support place(const Action& a,const string& id){
    if(!a.prop[LAPTOP].visible||!a.screen)return EDGE;
    string book=id.substr(0,2);
    float t=a.time;
    if(a.prop[MUG2].visible&&len(a.prop[MUG2].model.o-teaMark)<2){
        if((book=="07"&&t<8)||(book=="10"&&t<5)||(book=="12"&&t<8)||
           (book=="16"&&t>36)||book=="17"||(book=="19"&&(t<8||t>30)))
            return CUP;
    }
    if((book=="04"&&t<8)||(book=="11"&&t<8)||book=="05"||
       (book=="02"&&t<15)||(book=="15"&&t>24)||book=="03")
        return KEYS;
    return PAD;
}

inline void aroundMug(Gesture& hand,V cup,float u,float t,float phase){
    // The fingers curl around the far side, index just below the lip.
    // Her thumb rubs the near face. Pull away from the glaze before
    // lifting the little finger past the rim.
    float rock=sinf(phase+t*1.71f);
    float thumb=bell((t-2.37f-.47f*phase)*2.5f)-.52f*bell((t-2.86f-.47f*phase)*3.1f);
    V reach=cup+V{-113,50+.58f*rock,-55};
    float lift=sinf(pi*u);
    reach+=V{-66,163,-189}*lift;
    reach.z-=21*ss(1,.81f,u)*ss(.54f,.81f,u);
    float away=ss(.46f,.757f,u)*ss(1,.961f,u);
    reach+=V{-1.92f,18.35f*ss(.988f,.844f,u),-8.38f}*away;
    hand.solve(Frame::look(reach,X,-Z),u,{-.74f,-1,-.81f});
    for(int k=0;k<4;k++){
        float x=17.65f*k-26.8f;
        constexpr float curl[]={-8.f,-7.89f,-8.77f,-8.72f};
        float y=curl[k]+.16f*rock;
        float shorten=k==1?-4:k==3?11:0;
        hand.shape(k,u,{x,y+.88f,72-shorten*.56f},
            {x-.65f,y+1.2f,103-shorten},
            {x-.82f,y-.51f,123-shorten},
            {x-1.24f,y-8.09f+shorten*.39f,138-shorten});
    }
    hand.shape(4,u,{-15,-14,19},{-29,-24,39},{-33,-41,58},
                       {-24-4.16f*thumb,-65-1.9f*thumb,65.12f+.36f*thumb});
}

// Metacarpal arch over the keys. Each digit takes a separate path. The
// index trails on the pad as she finishes scrolling, with a second,
// smaller flick. The other fingers stay folded clear of the deck.
inline void notebook(Gesture& hand,Frame base,Support place,float u,float t,float phase,
                     float hit,float flick){
    bool pad=place==PAD;
    float soft=cosf(t*1.67f+phase);
    float roll=.043f*soft;
    V origin=pad?V{-56,36,188-14*flick}:V{-90,36,112};
    V aim=pad?V{.239f+roll,-.025f,-1}:V{.165f+roll,.004f,-1};
    origin.y+=.66f*soft-.45f*hit;
    Frame wrist=Frame::look(base.at(origin),base.dir(aim),base.dir({-.038f,1,0}));
    float rise=sinf(u*pi);
    float lap=ss(686,542,hand.wrist.o.y);
    wrist.o+=V{-123*lap,32+334*lap,0}*rise;
    hand.solve(wrist,u,{-1,-1,-.92f});
    for(int k=0;k<4;k++){
        float x=17.4f*k-26.7f;
        float s=k==1?1.07f:k==3?.825f:1;
        float y=2.21f-.98f*k;
        float z=k==3?62:k==1?75:72;
        float fan=(k-1.27f)*4.11f;
        float lead=bell((t-.71f+.13f*k)*6.1f);
        float hover=(1.62f+.94f*k)*sinf(3.4f*t+phase+.73f*k);
        float press=k==0?hit:0;
        if(pad&&k==0){
            hand.shape(k,u,{x,y,z},{x-1,y-1,z+31},
                      {x-1,-6-2*flick,z+49},{x-1.7f,-15.4f-2*flick,z+64});
            continue;
        }
        // Solve the last two segments on one forward arc. Moving
        // the tip straight down used to double the last joint back
        // over the nail on a sustained trackpad gesture.
        float height=pad?-9.48f+.38f*hover+.92f*k:-10.3f+.62f*hover+lead*3.46f-press*7.36f;
        float arch=(pad?10.78f:7.31f)-.84f*k+.54f*hover-press*4.95f;
        float a=31*s,b=20.47f*s,c=15.99f*s;
        float hinge=(pad?.443f:.375f)+.023f*k-.047f*press;
        float pitch=asinf(std::clamp((y+arch-height)/hypotf(b+c*cosf(hinge),c*sinf(hinge)),-.88f,.88f))
                    -atan2f(c*sinf(hinge),b+c*cosf(hinge));
        float first=z+root(a*a-arch*arch-sq(.44f*fan));
        float second=first+b*cosf(pitch);
        hand.shape(k,u,{x,y,z},{x+fan*.44f,y+arch,first},
                    {x+fan*.791f,y+arch-b*sinf(pitch),second},
                    {x+fan,height,second+c*cosf(pitch+hinge)});
    }
    hand.shape(4,u,{-21,-5,11},{-34,-11,33},{-48,-15+soft,52},{-59,-16+soft,69});
}

inline void atEdge(Gesture& hand,float u,float t,float phase){
    float lap=ss(695,562,hand.wrist.o.y);
    Frame rest=Frame::look({-466-83*lap,655+25*lap,-104},V{.89f,0,.46f});
    rest.o+=V{-153*lap,32+284*lap,0}*sinf(u*pi);
    hand.solve(rest,u,{-1,-1,-1});
    hand.rest(hand.wrist,u);
    for(int k=0;k<4;k++){
        float roll=u*(.5f+.5f*cosf(t*2.71f+phase+k))*(k==0?3.57f:1.21f);
        hand.finger[k][2].xyz+=Y*roll;
        hand.finger[k][3].xyz+=Y*(roll*1.17f);
    }
}

inline vector<Touch> seat(Take& take){
    int n=int(take.frames.size());
    vector<Touch> touch(n);
    // Keep the same spot when cutting back to the table. The handle
    // faces away from the forearm that crosses it on the way to the pad.
    for(auto& a:take.frames){
        auto& cup=a.prop[MUG2];
        if(cup.visible&&len(cup.model.o-V{-420,630,-220})<2)
            cup.model=Frame{teaMark}.turn(Y,134*deg);
    }
    auto leaning=[&](int i){
        const auto& p=take.frames[i].actor[JUNE];
        if(!p.visible||p.bone[HIPS].o.y>502)return false;
        auto& w=p.bone[WRIST_L];
        return len(w.z-V{.85f,-.08f,.52f})<.144f&&w.y.z<-.31f;
    };
    vector<Pose> original;
    for(auto& x:take.frames)original.push_back(x.actor[JUNE]);
    for(int i=0;i<n;){
        if(!leaning(i)){++i;continue;}
        int a=i;
        while(i<n&&leaning(i))++i;
        int b=i;
        if(b-a<21)continue;
        auto where=place(take.frames[(a+b)/2],take.id);
        float phase=fmodf(1.7f*take.id.back()+a*.329f,5.91f);
        int start=std::max(a-9,0),end=std::min(n-1,b+8);
        int ease=std::min((b-a)/2,where==CUP?19:12);
        // Only start a scroll that fits between landing and withdrawal.
        float ready=float(a==0?0:ease)/take.fps;
        float leave=float(b-a-(b==n?0:ease))/take.fps;
        float first=fminf(.89f+.121f*phase,leave-.15f);
        for(int j=start;j<=end;j++){
            auto& action=take.frames[j];
            auto& pose=action.actor[JUNE];if(!pose.visible)continue;
            float u=(a==0?1:ss(start,a+ease,j))*(b==n?1:ss(end,b-ease,j));
            // Blend from the neighbouring action, rather than tracking
            // the old airborne palm through the approach. Reorient the
            // complete wrist and knuckles together, with a separate
            // elbow arc. The pose filter rolls the change of direction.
            if(u<1){
                auto& anchor=original[j<(a+b)/2?start:end];
                if(anchor.visible){
                    pose.bone[ELBOW_L]=anchor.bone[ELBOW_L];
                    pose.bone[WRIST_L]=anchor.bone[WRIST_L];
                    for(int k=0;k<5;k++)for(int d=0;d<4;d++)
                        pose.finger[0][k][d]=anchor.finger[0][k][d];
                }
            }
            float t=float(j-a)/take.fps;
            Gesture hand(pose,0);
            if(where==EDGE)atEdge(hand,u,t,phase);
            else if(where==CUP){
                // A deliberate hold, so the wrist pass won't lift all five
                // fingers over the cup as if it were an obstacle.
                pose.anchor[0]=ss(.764f,.998f,u);
                aroundMug(hand,action.prop[MUG2].model.o,u,t,phase);
            }
            else{
                float hit=0,flick=0;
                if(where==KEYS&&a==0){
                    float lead=take.id=="04"?.763f:1.337f;
                    hit=bell((t-lead)*15.6f)+.91f*bell((t-lead-.43f)*16.3f);
                    bool left=t<lead+.215f;
                    float dt=fabsf(t-lead-(left?0:.43f));
                    touch[j]={ss(.225f,.06f,dt),left?-27.5f:-13.7f,ss(.088f,.024f,dt)};
                }else if(where==PAD&&first>=ready+.31f){
                    auto glide=[&](float at,float amount,float rate){
                        float s=t-at;
                        flick+=amount*bell(s*rate);
                        float down=ss(-.494f,-.266f,s)*ss(.201f,-.031f,s);
                        touch[j].weight=fmaxf(touch[j].weight,down*ss(.78f,.99f,u));
                    };
                    glide(first,1,3.47f);
                    if(first+.78f<=leave)glide(first+.63f,.53f,4.78f);
                }
                notebook(hand,action.prop[LAPTOP].model,where,u,t,phase,hit,flick);
            }
        }
    }
    return touch;
}

// Resolve contact after wrist and palm easing. Rotate the finger at the
// knuckle so the three segment lengths and the bend at the nail survive.
inline void landIndex(Action& a,Touch cue){
    if(cue.weight<=0)return;
    auto& deck=a.prop[LAPTOP].model;
    auto& finger=a.actor[JUNE].finger[0][0];
    V base=finger[0].xyz,tip=finger[3].xyz;
    V v=deck.local(tip);
    float pad=v.y-finger[3].w;
    if(!cue.x)cue.weight*=ss(32,21,pad);
    if(cue.weight<=0)return;
    // The finer rounded pad extends .4 mm below the guide. Use
    // the same skeleton at both resolutions and let the softer
    // pad flatten against the key or the trackpad.
    float goal=cue.x?16.105f-.79f*cue.drop:13.55f;
    float y=mix(pad,goal,cue.weight);
    a.actor[JUNE].indexSupport=deck.o.y+(cue.x?15.637f-keyDepth(y):13.23f);
    y+=finger[3].w+deck.o.y-base.y;
    float length=len(tip-base);
    y=std::clamp(y,-.91f*length,.91f*length);
    V aim=tip-base;
    if(cue.x)aim+=deck.x*((cue.x-v.x)*cue.weight);
    V dest=unit(aim*V{1,0,1},X)*root(length*length-y*y)+Y*y;
    V spin=cross(tip-base,dest);
    if(len(spin)<.001f)return;
    float angle=atan2f(len(spin),dot(tip-base,dest));
    for(int j=1;j<4;j++)finger[j].xyz=base+rot(finger[j].xyz-base,unit(spin),angle);
}

// The elbow can orbit the shoulder-to-wrist line without moving the
// hand or changing either bone length. A free palm on the laptop has a
// second degree of freedom about the fingertip that stays on the deck.
inline void swing(Pose& p,int side,float degrees){
    if(fabsf(degrees)<.001f)return;
    auto b=p.bone+(side?UPPER_R:UPPER_L);
    b[1].o=b[0].o+rot(b[1].o-b[0].o,unit(b[2].o-b[0].o),degrees*deg);
}
// During a pivot the long tail of his shirt swings out from the hip.
// Lead the hem by a few degrees with the whole free arm. His wrist
// follows the same arc on the return to the table, so the inner
// sleeve does not double over when he reaches across his chest.
inline void trailHem(Pose& p,int side,float degrees,bool level=true){
    if(degrees<=.0001f)return;
    Gesture hand(p,side);
    V root=p.bone[side?UPPER_R:UPPER_L].o;
    V out=(p.bone[CHEST].x*1.5f+p.bone[HIPS].x)*(side?-1.f:1.f);
    Frame w=hand.wrist;
    // Keep the hand level over the tabletop. While walking,
    // open the shoulder in the plane of the swinging arm.
    V axis=level?Y*(side?-1.f:1.f):unit(cross(w.o-root,out));
    auto turn=[&](V v){return rot(v,axis,degrees*deg);};
    hand.elbow.o=root+turn(hand.elbow.o-root);
    hand.move({root+turn(w.o-root),turn(w.x),turn(w.y),turn(w.z)},0);
}
inline void freeArm(Pose& p,const string& id,int i){
    if(id=="01"){
        trailHem(p,1,6.8f*bump(1454,1471,1479,1500,i));
    }else if(id=="02"){
        trailHem(p,1,5.8f*bump(874,890,899,914,i)+6.1f*bump(1251,1270,1282,1301,i)+
                    8.9f*bump(1442,1464,1481,1504,i));
    }else if(id=="09"){
        trailHem(p,1,2*bump(61,72,77,90,i),false);
        trailHem(p,1,3.2f*bump(949,958,965,978,i));
    }else if(id=="10"){
        trailHem(p,0,2.1f*bump(1390,1402,1412,1426,i),false);
        trailHem(p,1,4.3f*bump(1406,1422,1438,1456,i),false);
    }else if(id=="12")trailHem(p,1,5.8f*bump(1391,1407,1418,1434,i));
    else if(id=="13")trailHem(p,1,4.6f*bump(1531,1548,1563,1581,i),false);
    else if(id=="14")trailHem(p,1,5.3f*bump(1022,1038,1046,1064,i));
    else if(id=="15")trailHem(p,0,3.1f*bump(348,362,374,389,i),false);
}
// On the second release the cup stops turning under his left palm.
// Ease the elbow pole through that change without touching the wrist
// path, the length of either arm segment, or the time of release.
inline void releaseMug(Take& take){
    constexpr int start=1177,end=1204,radius=6;
    if(int(take.frames.size())<=end+radius)return;
    std::array<V,end-start+2*radius+1> elbows{};
    auto sample=[&](int i)->V&{return elbows[i-start+radius];};
    for(int i=start-radius;i<=end+radius;i++)
        sample(i)=take.frames[i].actor[FELIX].bone[ELBOW_L].o;
    for(int i=start;i<=end;i++){
        auto b=take.frames[i].actor[FELIX].bone+UPPER_L;
        V target{};float mass=0;
        for(int j=i-radius;j<=i+radius;j++){
            float w=bell(.34f*(j-i));
            target+=sample(j)*w;mass+=w;
        }
        V axis=unit(b[2].o-b[0].o);
        V c=b[0].o+axis*dot(axis,b[1].o-b[0].o);
        V d=target/mass-c;
        V radial=d-axis*dot(d,axis);
        b[1].o=c+unit(mix(b[1].o-c,radial,bump(start,1188,1197,end,i)))*len(b[1].o-c);
    }
}
inline void finish(Take& take,const vector<Touch>& touch){
    int n=int(take.frames.size());
    const auto& id=take.id;
    if(id=="20"||id=="00")return;
    vector<P> load(n,P{});
    for(int i=0;i<n;i++){
        auto& a=take.frames[i];
        auto& p=a.actor[JUNE];
        if(!p.visible)continue;
        landIndex(a,touch[i]);
        if(p.anchor[0]>=.01f)continue;
        V shoulder=p.bone[UPPER_L].o,b=p.bone[ELBOW_L].o,w=p.bone[WRIST_L].o;
        // Anticipate the edge only with the forearm reaching across
        // the board. A low elbow beside the chair is free to pass.
        float edge=ss(-704,-624,b.x)*ss(-333,-467,w.x);
        float over=ss(468,343,fabsf(b.z))*ss(476,337,fabsf(w.z));
        float low=ss(727,682,b.y)*ss(736,680,w.y)*ss(603,654,w.y);
        float rise=ss(-8,36,cross(unit(w-shoulder),b-shoulder).y);
        load[i].x=edge*over*low*rise;
        if(a.prop[LAPTOP].visible&&load[i].x>0){
            Frame palm=Hand::plane(p,0);
            float tilt=dot(palm.x,unit(w-b));
            float open=ss(.6f,.94f,palm.y.y)*ss(.45f,.78f,palm.z.x)*ss(-191,-24,w.z);
            load[i].y=load[i].x*open*ss(-.08f,-.51f,tilt);
        }
    }
    for(int i=0;i<n;i++){
        auto& frame=take.frames[i];
        auto& june=frame.actor[JUNE];
        if(june.visible){
            P amount{};
            float total=0;
            for(int k=std::max(0,i-9);k<=std::min(i+9,n-1);k++){
                float weight=bell((i-k)*.298f);
                amount+=load[k]*weight;
                total+=weight;
            }
            amount/=total;
            if(amount.y>.0001f){
                Gesture hand(june,0);
                V pivot=hand.finger[0][3].xyz;
                float rad=-28*amount.y*deg;
                Frame w=hand.wrist;
                w.o=pivot+rot(w.o-pivot,Y,rad);
                for(auto v:{&w.x,&w.y,&w.z})*v=rot(*v,Y,rad);
                hand.solve(w,1,hand.elbow.o-june.bone[UPPER_L].o);
            }
            float angle=30.5f*amount.x+8.9f*amount.y;
            if(id=="15")angle+=9*bump(751,762,768,779,i);
            // Ease the rolled sleeve clear as June lets go of the cup.
            if(id=="16")angle+=3.25f*bump(1441,1454,1458,1471,i);
            swing(june,0,angle);
            // Support the high hand at the box and the two short
            // returns to the tabletop from below the wrist.
            if(id=="01")swing(june,1,28*bump(40,126,720,832,i)+12*bump(178,223,282,342,i)
                                    +37*bump(824,872,1060,1099,i));
            if(id=="10")swing(june,1,44*bump(1326,1337,1351,1359,i));
            if(id=="13")swing(june,1,36*bump(109,121,137,153,i));
            if(id=="18")swing(june,1,-9*bump(1013,1025,1034,1046,i));
        }
        auto& felix=frame.actor[FELIX];
        if(!felix.visible)continue;
        freeArm(felix,id,i);
        // Lift both hands past the edge as he sits. Roll the left
        // elbow under the wrist at both ends of the two glass pickups.
        if(id=="13"){
            float sit=bump(1581,1593,1598,1609,i);
            if(sit>0)for(int side:{0,1}){
                Gesture g(felix,side);
                Frame next=g.wrist;
                next.o.y+=(side?9:14)*sit;
                g.solve(next,1,g.elbow.o-felix.bone[side?UPPER_R:UPPER_L].o);
            }
            swing(felix,0,-22*bump(1816,1827,1837,1849,i)-30*bump(2000,2014,2018,2031,i));
        }else if(id=="01"){
            swing(felix,0,-32*bump(2757,2769,2774,2787,i)-26*bump(2904,2919,2925,2938,i));
            swing(felix,1,-10*bump(431,453,496,515,i));
        }else if(id.starts_with("16")){
            // Turn both hands with the cup. His right elbow can open
            // out next to the table without fouling the shirt front.
            swing(felix,1,31.4f+11*ss(518,505,felix.bone[WRIST_R].o.x));
            auto& mug=frame.prop[MUG].model;
            float angle=30*deg;
            mug=mug.turn(Y,angle);
            // The left hand releases for the argument and returns
            // only once. Carry the last fingertip past the rim first.
            float lift=id=="16"?1-bump(176,200,990,1016,i)-ss(1194,1216,i):0;
            for(int side:{0,1}){
                float turn=angle*(side?1:lift);
                if(turn<=.0001f)continue;
                Gesture g(felix,side);
                Frame next=Frame{}.turn(Y,turn)*g.wrist;
                next.o=mug.o+rot(g.wrist.o-mug.o,Y,turn);
                g.solve(next,1,g.elbow.o-felix.bone[side?UPPER_R:UPPER_L].o);
            }
            swing(felix,1,-54);
        }
        // When the palm is spoken for, carry the correction in the
        // elbow. Keep the fingertip contacts fixed in world space.
        if(id=="16"){
            float held=1-bump(162,180,981,1016,i)-ss(1176,1217,i);
            float cradle=bump(47,118,151,169,i);
            swing(felix,0,-29*held-9*cradle-35*bump(987,1008,1015,1029,i)
               +11*bump(1018,1032,1057,1084,i)+9*bump(1110,1143,1163,1189,i));
        }else if(id=="01"){
            swing(felix,1,-31*bump(613,692,845,866,i)-18*bump(813,837,848,861,i));
            swing(felix,0,-32*bump(1604,1627,1645,1672,i)-25*bump(3012,3052,3085,3123,i));
        }else if(id=="10"){
            swing(felix,0,-27*bump(333,366,488,550,i)-27*bump(811,895,974,1008,i)
                          -15*bump(956,976,985,1004,i));
        }else if(id=="07")swing(felix,0,-13*bump(419,442,462,492,i));
        else if(id=="13")swing(felix,0,-17*bump(1224,1240,1265,1281,i));
        else if(id=="14")swing(felix,1,-21*bump(420,448,492,521,i));
        else if(id=="17")swing(felix,0,-10*bump(51,62,72,89,i));
        else if(id=="19"){
            // On the lean the elbow needs the space beside the
            // table. Turn the page with the hand about his wrist,
            // keeping the print facing him and all five pads planted.
            float lean=bump(391,436,481,522,i);
            swing(felix,1,33*(ss(1114,1080,i)-lean)+7*bump(1052,1077,1087,1107,i));
            if(lean>0){
                auto& page=frame.prop[LETTER].model;
                Gesture hand(felix,1);
                Frame w=hand.wrist;
                auto turn=[&](V v){return rot(v,page.z,24*deg*lean);};
                page.o=w.o+turn(page.o-w.o);
                page.x=turn(page.x);page.y=turn(page.y);
                hand.move({w.o,turn(w.x),turn(w.y),turn(w.z)},0);
            }
        }
    }
    if(id=="16")releaseMug(take);
}
} // namespace tableActing
} // namespace jf
