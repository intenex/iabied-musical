#pragma once
#include "../direction.hpp"
#include "../portrait.hpp"
#include "edit.hpp"

namespace jf::curtain {

inline void blink(Expression& e,float t,std::initializer_list<float> beats){
    for(float hit:beats){
        float f=t-hit;
        e.blink=std::max(e.blink,bump(-.09f,-.022f,.022f,.137f,f));
    }
}
inline void lean(Pose& p,float pitch,float yaw,float tilt){
    Frame tr=Frame{}.turn(Y,yaw).turn(X,pitch).turn(Z,tilt);
    studio::carry(p,studio::about(p.bone[HIPS].o,tr),SPINE,WRIST_R);
}
// A shortest-arc quaternion blend can change sides at a half turn.
// Unfurl both wrists through the front of the body. This fixes the
// rotation branch even when the wave passes across the vertical.
inline void arcSolve(Gesture& g,Frame goal,float weight,V pole,V front){
    Frame rest=g.wrist;
    g.solve(goal,weight,pole);
    if(weight<=0||weight>=1)return;
    auto from=simd_quaternion(simd_matrix(rest.x,rest.y,rest.z));
    auto to=simd_quaternion(simd_matrix(goal.x,goal.y,goal.z));
    Q delta=simd_mul(to,simd_inverse(from)).vector;
    if(dot(delta.xyz,cross(-Y,front))<0)delta=-delta;
    V axis=unit(delta.xyz);
    float angle=weight*2*atan2f(len(delta.xyz),delta.w);
    g.move(Frame{g.wrist.o,rot(rest.x,axis,angle),rot(rest.y,axis,angle),rot(rest.z,axis,angle)},0);
}
inline void wave(Pose& p,int hand,float weight,float phase,bool child){
    if(weight<=0)return;
    float s=hand?-1:1;
    float a=phase*(child?10.2f:7.12f);
    float beat=sinf(a-.52f)+.113f*sinf(a*2-.77f);
    float roll=.382f*sinf(a)+.047f*cosf(2*a);
    float scale=child?.71f:1;
    V shoulder=p.bone[hand?UPPER_R:UPPER_L].o;
    V wrist=shoulder+V{s*(124+62*beat),162+13*cosf(2*a),166+24*cosf(a)}*scale;
    Frame up=Frame::look(wrist,Y,-Z).turn(X,child?-.437f:.121f)
                    .turn(Y,s*roll).turn(Z,s*(.132f+.082f*sinf(a-.27f)));
    Gesture palm(p,hand);
    arcSolve(palm,up,weight,V{.743f*s,-.669f,.141f},Z);
    for(int d=0;d<4;d++){
        float spread=(d-1.44f)*.126f*s;
        studio::open(palm,d,weight,V{spread,-.059f+.048f*sinf(a-.25f*d),1});
    }
    studio::open(palm,4,weight,V{-.67f*s,-.128f,.89f});
}
// She stops at the kerb on her right foot, plants her left and rocks
// toward the caller. Keep both ankle contacts while the weight shifts.
inline void plantFeet(Pose& p,float t,float reply,float bow){
    float arrive=ss(21.216f,21.823f,t),plant=ss(21.422f,21.872f,t);
    float takeoff=1-arrive;
    float bounce=bell((t-21.811f)/.148f)+.52f*bell((t-22.612f)/.143f);
    float follow=cosf((t-22.6f)*3.14f);
    V weight={57*takeoff-19*bounce+8*sinf(2.04f*t)+reply*(15+6*follow),
        -5.1f-16*bounce-26*takeoff-12*bow+2.2f*follow,
        42*takeoff+9*bow-7*reply};
    Frame shift=studio::about(p.bone[HIPS].o,Frame{}.turn(Y,-.33f*takeoff+.023f*reply));
    shift.o+=weight;
    studio::carry(p,shift,HIPS,WRIST_R);
    for(int side=0;side<2;side++){
        int thigh=side?THIGH_R:THIGH_L;
        auto& upper=p.bone[thigh];
        auto& knee=p.bone[thigh+1];
        auto& shoe=p.bone[thigh+2];
        float a=len(upper.o-knee.o),b=len(knee.o-shoe.o);
        upper=shift*upper;
        float swing=side?0:sin(pi*plant);
        float forward=side?0:1-plant;
        shoe=shoe.turn(Y,-.57f*forward).turn(X,.187f*swing);
        shoe.o+=V{153*forward+(side?-11.f:17.f),61*swing,27*forward};
        shoe.o.y=ankleHeight(ADA)+61*swing;
        V line=shoe.o-upper.o;
        float distance=len(line);
        float along=(a*a-b*b+distance*distance)/(2*distance);
        V axis=unit(line),pole=shoe.z+X*(side?-.157f:.157f);
        knee.o=upper.o+axis*along+unit(pole-axis*dot(pole,axis))*root(a*a-along*along);
    }
}
inline void outside(Action& a,const Edit& edit,const Pose& rest){
    float t=a.time;
    float arrival=ss(21.21f,22.31f,t);
    float again=ss(edit.child(),edit.child()+1.08f,t);
    float first=bump(22.21f,22.91f,24.77f,25.64f,t);
    float hello=bump(edit.child()+1,edit.child()+1.67f,edit.child()+3.18f,edit.child()+3.85f,t);
    float last=bump(edit.company()+.5f,edit.company()+1.13f,edit.company()+2.73f,edit.company()+3.59f,t);
    float reply=first+hello+last;
    float bow=bell((t-edit.child()-4.53f)/.446f);
    float h=sin(t*2.88f);
    Pose& p=a.actor[ADA];
    p=rest;
    lean(p,-.061f-.119f*arrival+.238f*bow,-.057f+.091f*reply,.063f*reply+.021f*h);
    Frame& head=p.bone[HEAD];
    float tilt=-.046f+.052f*sinf(t*2.37f)+.087f*hello;
    float glance=ss(21.46f,22.15f,t);
    head=head.turn(Y,-.103f+.052f*cosf(t*2.65f)+.038f*again)
            .turn(X,-.181f-.39f*glance+.173f*bow+.014f*h).turn(Z,tilt);
    auto& e=p.e;
    e.gazeY=.109f+.157f*ss(21.26f,21.53f,t)-.171f*bow+.017f*h;
    e.gazeX=-.042f+.046f*sinf(t*4.31f)+.048f*hello;
    e.smile=.28f+.233f*arrival+.35f*reply;
    e.cheek=.19f+.32f*e.smile;
    e.jaw=.089f+.179f*reply+.136f*bell((t-22.42f)/.427f)+.052f*reply*h;
    e.squint=.055f+.217f*reply+.16f*bow;
    e.inner=.164f+.29f*bell((t-22.26f)/.323f)+.194f*hello;
    e.wide=.08f+.083f*arrival;
    e.arch=.105f*sinf(2.026f*t);
    e.wry=.13f*reply;
    blink(e,t,{21.651f,24.921f,27.167f,edit.child()+.676f,edit.child()+4.394f,edit.company()+2.3f});
    e.blink=std::max(e.blink,.918f*ss(.69f,.96f,bow));
    p.pupil=.462f+.027f*h;
    p.fringe=V{.674f*h,.66f*reply,1.13f*sinf(t*2.15f)};
    p.knot=p.fringe*.52f;
    p.lagX=2.3f*reply;
    takeStrap(p,0,1,0);
    {   // Let her elbow sink a little: held out in front, the sleeve folds deep enough in the armpit to open.
        V shoulder=p.bone[UPPER_L].o,&elbow=p.bone[ELBOW_L].o;
        elbow=shoulder+rot(elbow-shoulder,unit(p.bone[WRIST_L].o-shoulder),-.2f);
    }
    wave(p,1,reply,t-22.26f,true);
    plantFeet(p,t,reply,bow);
    studio::carry(p,Frame{school}.turn(Y,-.291f),HIPS,FOOT_R);
}

inline void coffee(Pose& p,Frame cup){
    // The handle is on the far side. Keep the pads on the cylinder
    // while the wrist brings the mug up in greeting.
    Frame wall=cup.turn(Y,pi);
    Gesture hold(p,1);
    Frame goal=wall*Frame::look({64,50,69},-Z,X);
    hold.solve(goal,1,V{-.53f,-.774f,.141f});
    Grip grasp(p,wall,1,{});
    grasp.amount=1;
    Frame solved=hold.wrist;
    V elbow=hold.elbow.o;
    grasp.rim(40,-1);
    hold.elbow.o=elbow;
    hold.wrist=solved;
    // The thumb runs along the far surface, opposite the four fingers.
    // Seat the distal pads on the slightly tapered glaze. Intermediate
    // joints stand off far enough to keep the chords outside the mug.
    grasp.bend(4,{63,72,57},{39,77,49},{21,77,47},{4,74,49});
    for(int d=0;d<5;d++)for(int k=0;k<4;k++){
        Q& point=hold.finger[d][k];
        V q=wall.local(point.xyz);
        if(d<4)q.y=78.32f-d*18.11f+(.86f-.537f*d)*k;
        if(k>=2||d<4){
            float surface=mix(39.f,40.7f,ramp(11,95,q.y));
            float gap=k==0?7.67f:k==1?2.84f:k==2?(d==1?2.26f:1.913f):.151f;
            q.xz*=(surface+point.w+gap)/simd_length(q.xz);
        }
        point.xyz=wall.at(q);
    }
}
inline void neighbourWindow(Action& a,const Edit& edit,const Pose& rest){
    Pose& p=a.actor[OKAFOR];
    p=rest;
    float t=a.time;
    float first=bump(17.48f,18.63f,19.37f,20.84f,t);
    float again=bump(edit.toast()+1.41f,edit.toast()+2.571f,edit.toast()+3.37f,edit.toast()+4.59f,t);
    float last=bump(edit.company()+.93f,edit.company()+2.16f,edit.company()+3.062f,edit.company()+4.61f,t);
    float lift=first+again+last;
    float show=ss(edit.toast()-.31f,edit.toast()+.4f,t);
    float h=cosf(2.151f*t);
    float glance=ss(16.98f,17.52f,t);
    float nod=bell((t-18.896f)/.204f)+bell((t-edit.toast()-3.51f)/.326f);
    lean(p,.071f+.018f*h+.048f*nod,-.147f+.09f*lift,.029f*lift+.015f*h);
    auto& head=p.bone[HEAD];
    head=head.turn(Y,-.184f+.099f*glance+.181f*show+.038f*cosf(t*2.39f))
             .turn(X,.141f+.21f*glance-.127f*lift-.24f*show+.13f*nod)
             .turn(Z,.059f+.058f*lift-.019f*h);
    auto& e=p.e;
    e.smile=.52f+.14f*glance+.26f*lift;
    e.cheek=.22f+.52f*e.smile;
    e.jaw=.036f+.106f*lift+.026f*h;
    e.inner=.34f+.14f*lift+.14f*bell((t-17.574f)/.383f);
    e.wry=.045f*lift;
    e.arch=.05f+.05f*lift;
    e.outer=.40f+.16f*lift; // an open, glad brow
    e.squint=.34f+.12f*lift+.162f*nod; // the lids close round a smile: wide open, he stares
    e.droop=.22f;
    float follow=bump(18.31f,18.729f,19.71f,20.721f,t);
    float answer=bell((t-edit.toast()-2.865f)/.437f);
    e.gazeX=-.109f+.079f*show+.014f*cosf(4.43f*t)+.067f*follow-.026f*answer;
    e.smile+=.159f*follow+.13f*answer;
    e.cheek+=.116f*follow+.077f*answer;
    e.jaw+=.079f*answer;
    e.gazeY=-.069f-.19f*glance+.218f*show+.033f*h+.061f*follow;
    p.pupil=.477f+.013f*h;
    blink(e,t,{17.021f,19.812f,edit.toast()+1.211f,edit.toast()+4.02f,edit.company()+3.15f});
    // Hand and drink remain a single rigid unit, with a small arc in
    // depth as the elbow unfolds. The coffee stays level.
    Frame mug{{-155-83*lift,985+303*lift+6*h,201+89*lift+17*sinf(lift*pi)}};
    coffee(p,mug);
    float nodBack=bump(19.26f,19.84f,20.53f,21.31f,t);
    wave(p,0,nodBack,t-19.45f,false);
    Frame place=Frame{neighbour}.turn(Y,pi-.175f);
    studio::carry(p,place,HIPS,FOOT_R);
}
// Invert the palm binding to give Mr Okafor his own stoneware. The
// breakfast mug stays on the kitchen table throughout the camera move.
inline Frame coffeeFrame(const Pose& p){
    const auto& hand=p.bone[WRIST_R];
    Frame cup{{},hand.y,hand.x,-hand.z};
    cup.o=hand.o-cup.dir({64,50,69});
    return cup;
}
} // namespace jf::curtain
