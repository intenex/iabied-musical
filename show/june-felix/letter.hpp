#pragma once
#include "gesture.hpp"
#include "grip.hpp"

namespace jf {
// A letter has a front and back even when it is out of focus. Both hands
// can take the weight at once, including during the hand-off at dawn.
inline Frame shortTurn(Frame a,Frame b,float t){
    if(t<=0)return a;
    if(t>=1)return b;
    auto qa=simd_quaternion(simd_matrix(a.x,a.y,a.z));
    auto qb=simd_quaternion(simd_matrix(b.x,b.y,b.z));
    auto q=simd_slerp(qa,qb,t);
    return {mix(a.o,b.o,t),simd_act(q,X),simd_act(q,Y),simd_act(q,Z)};
}
inline void eyeRub(Action& a,bool left=false){
    auto& p=a.actor[FELIX];
    float t=left?a.time-44.13f:a.time;
    float side=left?-1:1;
    float hand=bump(.47f,.995f,1.489f,1.974f,t);
    if(hand<=0)return;
    auto& h=p.bone[HEAD];
    h=h.turn(X,hand*.111f).turn(Z,-.119f*hand*side);
    float stroke=ss(.99f,1.213f,t)-ss(1.233f,1.414f,t);
    float shut=bump(.689f,.846f,1.688f,1.918f,t);
    p.e.blink=std::max(p.e.blink,shut);
    p.e.knit+=.106f*shut;p.e.droop+=.12f*hand;
    Frame face=h;
    face.o=p.skull(FELIX).o;
    V dot={(-29-10*stroke)*side,1-3*sinf(t*23.7f),0};
    if(left){
        dot.x+=5.5f+12.11f*ss(1.28f,1.636f,t);
        dot.y+=6.1f-5.81f*ss(1.073f,1.458f,t);
    }else{
        dot.x-=19.1f+5.61f*ss(1.32f,1.589f,t);
        dot.y+=14.34f-3.86f*ss(1.18f,1.45f,t);
    }
    dot.z=1.26f*Head(FELIX).cornea(dot.x/1.26f,dot.y/1.26f)+(left?7.83f:18.44f+2.43f*stroke);
    Frame pad=face.offset(dot);
    // Mirror targets but keep the wrist frame right-handed. Contact
    // slides outward and clears the cheek before the hand drops.
    Gesture arm(p,left?0:1);
    Frame goal=pad*Frame::look({-96*side,-66,52},V{.736f*side,.69f,-.225f},Z);
    arm.solve(goal,hand,h.dir({-.883f*side,-.56f,.352f}));
    pad.x*=side;
    Grip contact(p,pad,left?0:1,{});
    contact.amount=hand;
    // As the index crosses the closed lid, the longer second finger
    // rides up over the side of the nose. Uncurl the ring finger with
    // it so its pad brushes across the cheek instead of digging in.
    float home=1-stroke;
    float finish=bell((t-1.404f)/.094f);
    float ridge=left?.61f*home+4.78f*finish:6.11f*home+.27f*finish;
    float roll=left?1.26f*finish:6.4f*home;
    float press=bell((t-1.026f)/.077f);
    float lid=left?1.96f*finish-2.31f*press-1.93f*bell((t-1.229f)/.054f):
                   .67f-.43f*home-1.41f*finish;
    contact.bend(0,{-61,2,27},{-34,13,16},{-13,11,6+.62f*lid},{0,2,-1+lid});
    contact.bend(1,{-48,-13,33},{-20,-6,15+.28f*ridge},{0,-8,8+.66f*ridge},{14,-16,8+ridge});
    contact.bend(2,{-41,-28,37},{-16,-25,16+.18f*roll},{1,-31,12+.65f*roll},{3,-47,19+roll});
    contact.bend(3,{-38,-44,39},{-19,-46,22},{-12,-57,13},{-19,-67,21});
    contact.bend(4,{-77,-37,19},{-82,-10,8},{-70,10,0},{-51,19,4});
}
// The thumb slides under the bottom edge, four pads spread across
// the upper face. On release the thumb clears the sheet first.
inline void edgeGrip(Pose& p,Frame page,float hold,float pinch,float pull){
    if(hold<=0)return;
    Frame frame=page.offset({0,-pull,0});
    Frame anchor=Frame::look({87,-56,32},V{-.467f,.827f,-.16f},Z);
    Gesture hand(p,1);
    hand.solve(frame*anchor,hold,p.bone[CHEST].dir({-.67f,-1,.21f}));
    Grip grip(p,frame,1,{});
    grip.amount=hold;
    float open=1-pinch;
    for(int j=0;j<4;j++){
        float x=39.f+j*17.85f;
        float y=7-(j==3?7:j==0?4:0);
        float d=j==3?.81f:j==1?1.08f:1;
        grip.bend(j,{x,y,18.81f},{x-14*d,y+29*d,12.23f+3*open},
            {x-23*d,y+48*d,9.42f+5*open},{x-29*d,y+64*d,7.06f+5*open});
    }
    // Unhook around the edge. Let the tip describe a quarter circle
    // instead of interpolating through the two faces of the sheet.
    float clear=ss(.01f,.463f,open),across=ss(.51f,.994f,open);
    grip.bend(4,{57,-38,16},{40,-22-9*clear,-.8f+18*across},
        {35,-3-24*clear,-14+21*across},{32,16-35*clear,-10+23*across});
}
inline void corner(Pose& p,Frame doc,int side,float y,float hold,float close,float spread,float depth=25){
    if(hold<=0)return;
    float s=side?1:-1;
    Frame frame=doc.offset({s*spread,y,0});
    Frame anchor=Frame::look({s*152,-14,depth},V{-.72f*s,.54f,-.47f},V{s*.21f,.09f,-1});
    Gesture arm(p,side);
    arm.solve(frame*anchor,hold,p.bone[CHEST].dir({-s*.725f,-1,.18f}));
    // Keep the thumb opposite the index. A slight fan of the lower
    // fingers lets one edge clear the pads before the wrist pulls away.
    float open=1-close;
    Grip grip(p,frame,side,{});
    grip.amount=hold;
    for(int j=0;j<4;j++){
        float lower=33.6f-j*18.f;
        float d=j==3?27:j==2?8:j==1?-3:1;
        float dy=(1-j)*1.52f;
        float dz=j==3?5:j==2?2:1;
        grip.bend(j,{s*(123+.39f*d),lower,-19},
            {s*(94+.51f*d),lower+10+dy,-13.7f-dz-4*open},
            {s*(73+.71f*d),lower+14+dy,-9.52f-dz*.51f-12*open},
            {s*(56+d),lower+18+dy,-6.89f-17*open});
    }
    grip.bend(4,{s*131,11,26},{s*112,22,19+7*open},{s*88,38,13.43f+14*open},{s*69,48,10.3f+19*open});
}
// The first reading ends with an expansive gesture. Let the back of the
// page describe the arc. Felix keeps his palm facing him, thumb in front.
inline void waveOffer(Action& a){
    auto& p=a.actor[FELIX];
    auto& page=a.prop[LETTER].model;
    float t=a.time;
    float show=bump(18.831f,19.625f,22.64f,23.266f,t);
    if(show<=0)return;
    float push=ss(19.261f,19.995f,t)-ss(22.426f,23.027f,t);
    Frame goal=Frame::look(V{319+28*push,750+17*push+4*sinf(t*3.16f),33-131*push},
                           V{.88f,.51f-.17f*push,-.121f+.318f*push}).turn(Z,.119f*push);
    page=shortTurn(page,goal,show);
    Gesture arm(p,1);
    arm.solve(page*Frame::look({93,-50,-17},V{-.56f,.83f,0},-Z),show,V{.17f,-.864f,-1});
    Grip grip(p,page,1,{});
    grip.amount=show;grip.read();
}
template<class Aim>
inline void letter(Action& a,const string& id,Aim aim){
    float t=a.time;
    auto& p=a.actor[FELIX];
    if(!a.prop[LETTER].visible||!p.visible)return;
    if(id=="01"){
        waveOffer(a);
        return;
    }
    if(id!="17"&&id!="19")return;
    a.verso=true;
    auto& page=a.prop[LETTER].model;
    if(id=="17"){
        if(t<2.2f){
            eyeRub(a);
            a.shot={SINGLE,0,2.2f,FELIX,JUNE,-1,.284f};
        }else if(t<10.98f)a.shot.start=2.2f;
        if(t<34.029f)return;
        float lift=ss(34.466f,35.12f,t);
        float flip=ss(35.126f,36.361f,t);
        float pass=sinf(pi*flip);
        float angle=-pi*flip;
        float set=ss(36.43f,37.41f,t);
        float bob=2.97f*sinf(t*4.236f)+1.84f*sinf(t*1.93f);
        Frame home=Frame::look({401.87f,631.51f,-73.88f},Y,V{-.96f,0,.296f});
        Frame hold=Frame::look({397-19*pass+34*set,753+4*pass-16*set+bob,51+2*pass+20*set},
                               V{1,.658f-.383f*pass+.18f*set,-.079f}).turn(Z,-.036f+.051f*pass);
        page=shortTurn(home,hold,lift).turn(Y,angle);
        page.o+=V{48,39,7}*sinf(pi*lift);
        a.curl=6*lift+21*pass;
        // Let the far edge come round before intercepting it. Until
        // then, his left hand waits on the near side of the table.
        float arc=bump(33.971f,34.428f,36.054f,36.423f,t);
        float pinch=bump(34.556f,34.787f,35.758f,35.994f,t);
        float touch=ss(35.262f,35.795f,t);
        float close=ss(35.633f,35.845f,t);
        Frame support=page;
        support.o+=Y*(4*ss(.26f,0,lift)+32*bell((t-34.224f)/.122f));
        float withdraw=ss(35.774f,36.073f,t);
        support.o+=page.dir({-153*ss(35.941f,36.308f,t),0,4*withdraw});
        edgeGrip(p,support,arc,pinch,14*ss(.351f,0,lift)+69*withdraw);
        float second=ss(36.132f,36.598f,t);
        corner(p,page.turn(Y,pi),1,5,second,second,50*(1-second),31);
        float near=109-75*ss(.582f,1,flip);
        corner(p,page.turn(Y,pi),0,near,touch,close,70*(1-close),31-31*pass);
        float wait=bump(35.219f,35.489f,35.526f,35.722f,t);
        if(wait>0)Gesture(p,0).shift(V{164,9,19}*wait);
        aim(FELIX,page.at({0,114,0}),.052f,-.138f,.84f*bump(34.04f,34.452f,36.836f,37.566f,t),
            .971f*bump(33.98f,34.289f,36.792f,37.19f,t));
        if(t>=34.08f&&t<35.218f)a.shot={INSERT,34.08f,35.218f,-1,-1,LETTER,.45f};
        else if(t>=35.218f&&t<37.95f)a.shot.start=35.218f;
    }else{
        // He has kept the offer all night. Show it one last time before
        // it lands on the breakfast table with the type facing down.
        float drop=ss(36.179f,36.91f,t);
        float release=ss(36.596f,36.814f,t);
        float fade=ss(37.327f,36.949f,t);
        Frame home=Frame::look({391,631.52f,-58},Y,V{-.954f,0,.3f});
        Frame actor=page;
        float ready=ss(35.772f,36.228f,t);
        auto lower=Frame::look(V{394,759,12},V{.886f,.496f,-.047f});
        actor=shortTurn(actor,lower,ready);
        actor=shortTurn(actor,home,drop);
        actor.o+=V{-29,31,3}*sinf(pi*drop);
        page=actor.turn(Y,pi);
        a.curl=6*(1-drop)+24*sinf(pi*drop);
        Frame weight=actor;
        weight.o+=Y*ss(36.928f,37.217f,t)*30;
        edgeGrip(p,weight,fade,1-release,27*release);
        if(t>=36.214f&&t<37.075f)a.shot={INSERT,36.214f,37.075f,-1,-1,LETTER,.31f};
        else if(t>=35.21f&&t<36.214f)a.shot.end=36.214f;
        else if(t>=37.075f&&t<45.08f)a.shot.start=37.075f;
    }
}
} // namespace jf
