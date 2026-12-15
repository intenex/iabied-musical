#pragma once
#include "gesture.hpp"
#include "grip.hpp"

namespace jf {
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
    contact.follow(goal);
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
// The opening begins centimetres from Felix's right hand. Support the
// right edge between the pad of the thumb and the middle finger. The
// wrist stays beyond the corner so the palm can wrap around the sheet.
// Use the same grip across the join into the first conversation.
inline void holdFirstPage(Action& a,float t){
    if(t>=8.89f)return;
    auto& page=a.prop[LETTER].model;
    auto& actor=a.actor[FELIX];
    auto& wrist=actor.bone[WRIST_R];
    auto& elbow=actor.bone[ELBOW_R];
    float read=ss(.37f,-.43f,t);
    // A small regrip as the title draws back. The index unweights
    // first. The little finger follows the ring finger off the page.
    float index=bump(-8.74f,-8.19f,-7.35f,-6.72f,t)+bump(-4.5f,-3.93f,-3.72f,-3.095f,t);
    float ease=bump(-3.97f,-3.41f,-2.93f,-2.042f,t);
    float curl=ss(-7.89f,-7.13f,t)-.48f*ss(-4.1f,-3.29f,t)+.27f*ss(-2.21f,-1.23f,t);
    float adjust=ss(-4.33f,-3.87f,t)-.63f*ss(-1.74f,-.94f,t);
    float turn=ss(-2.14f,-3.59f,t);
    float pinky=.63f*turn+.37f*bump(-3.81f,-3.24f,-2.69f,-2.09f,t);
    // Tiny movements about the opposed pads, including the intake of
    // breath as the door opens. The title camera follows no hand joints.
    float roll=read*(.0027f*sinf(2.71f*t)+.0064f*adjust);
    float lift=read*(.36f*sinf(t*2.48f)+.11f*sinf(t*7.43f)+1.27f*adjust);
    V fulcrum{69,51,0};
    page=page.offset(fulcrum+Y*lift).turn(Z,roll).turn(X,read*(.012f*index-.025f*adjust)).offset(-fulcrum);
    auto anchor=Frame::look({154,-18+2*adjust,36},V{-.55f,.47f,-.69f},V{.54f,-.15f,-1.f});
    V old=wrist.o;
    wrist=page*anchor;
    elbow.o+=(wrist.o-old)*.38f;
    Grip grip(actor,page,1,{});
    grip.amount=1;
    grip.bend(0,{130,43+2*turn,-13.6f},{101,54+3.2f*turn+1.4f*index,-18.4f-2.66f*index},
                {81+1.6f*index,60+4.45f*turn+2.53f*index,-12.74f-2.41f*index},
                {65+3.21f*index,62+5.84f*turn+3.78f*index,-6.17f-3.37f*index});
    grip.bend(1,{121,27,-16.5f},{89,40,-18.66f},{68,45,-12.07f},{51,46.5f,-6.71f});
    grip.bend(2,{115,10.94f,-17.73f},{84,21-.62f*turn,-19.31f-1.56f*curl-2.08f*ease},
                {65+1.91f*turn,27-.63f*curl-1.19f*turn,-13.48f-1.11f*curl-2.36f*ease},
                {51+2.64f*turn+2.51f*curl,30-1.45f*curl-2.04f*turn,-7.29f-.51f*curl-1.33f*ease-.9f*turn});
    grip.bend(3,{113,-6,-14.45f},{88,1-2.6f*curl-1.52f*pinky,-19.51f-1.14f*curl-1.62f*pinky},
                {72+.83f*curl+1.04f*pinky,7-3.12f*curl-3.23f*pinky,-16.17f-1.32f*curl-2.27f*pinky},
                {60+1.19f*curl+2.31f*pinky,11-5.12f*curl-4.82f*pinky,-9.18f-2.32f*curl-2.83f*pinky});
    grip.bend(4,{132,1,28.57f},{108,17,22.98f},{88,34,15.69f},{70,49,9.61f});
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
    grip.follow(frame*anchor);
    float open=1-pinch;
    for(int j=0;j<4;j++){
        float x=39.f+j*17.85f;
        float y=7-(j==3?7:j==0?4:0);
        float d=j==3?.81f:j==1?1.08f:1;
        grip.bend(j,{x,y,18.81f},{x-14*d,y+29*d,12.23f+3*open},
            {x-23*d,y+48*d,9.42f+5*open},{x-29*d,y+64*d,7.06f+5*open});
    }
    // The thumb travels around the edge in three beats. Abduct the
    // whole digit first, then roll its pad and let the tip rise.
    // Preserve room for both phalanges throughout the sweep.
    float clear=ss(0,.537f,open),across=ss(.481f,.934f,open);
    float rise=ss(.797f,1,open);
    grip.bend(4,{57,-38,16},{40-4*clear-5*across,-22-8*clear,-.8f+17*across},
        {35-18*clear-6.66f*across,-3-22*clear+7*rise,-14+23*across},
        {32-30*clear-6.21f*across+4.92f*rise,16-37*clear+16.38f*rise,-10+23*across});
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
    grip.follow(frame*anchor);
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
// The printed face stays with the reader until he turns the sheet
// over. Both hands can take the weight during the hand-off at dawn.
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
        // Read the offer first. When his eyes leave it for June, turn
        // it over in thought. The audience sees the print only then.
        float turn=a.turnPage=t-.96f;
        float flip=ss(35.126f,36.361f,turn);
        float pass=sinf(pi*flip);
        float angle=-pi*flip;
        float set=ss(36.43f,37.41f,turn);
        float bob=2.97f*sinf(t*4.236f)+1.84f*sinf(t*1.93f);
        Frame home=Frame::look({401.87f,631.51f,-73.88f},Y,V{-.96f,0,.296f});
        Frame hold=Frame::look({397-19*pass+34*set,753+4*pass-16*set+bob,51+2*pass+20*set},
                               V{1,.658f-.383f*pass+.18f*set,-.079f}).turn(Z,-.036f+.051f*pass);
        page=shortTurn(home,hold,lift).turn(Y,angle);
        page.o+=V{48,39,7}*sinf(pi*lift);
        a.curl=6*lift+21*pass;
        // Let the far edge come round before intercepting it. Until
        // then, his left hand waits on the near side of the table.
        float arc=ss(33.971f,34.428f,t)*ss(36.423f,36.054f,turn);
        float pinch=ss(34.556f,34.787f,t)*ss(36.062f,35.872f,turn);
        float reach=turn+.066f*ss(35.11f,35.514f,turn);
        float touch=ss(35.191f,35.811f,reach);
        float close=ss(35.605f,35.845f,reach);
        Frame support=page;
        support.o+=Y*(4*ss(.26f,0,lift)+32*bell((t-34.224f)/.122f));
        float withdraw=ss(35.895f,36.146f,turn);
        support.o+=page.dir({-182*ss(35.941f,36.308f,turn),0,4*withdraw});
        edgeGrip(p,support,arc,pinch,14*ss(.351f,0,lift)+69*withdraw);
        float second=ss(36.116f,36.707f,turn);
        corner(p,page.turn(Y,pi),1,5,second,second,94*(1-second),37);
        float near=64-30*ss(.582f,1,flip);
        corner(p,page.turn(Y,pi),0,near,touch,close,69*(1-close),35-10*pass);
        float wait=bump(35.156f,35.443f,35.523f,35.752f,reach);
        if(wait>0)Gesture(p,0).shift(V{123,-18,12}*wait);
        // Keep the leading pads outside the paper until the edge
        // crosses between them. His right wrist circles the corner.
        float catchEdge=bump(35.573f,35.735f,35.793f,35.921f,reach);
        Gesture(p,0).shift(page.dir({22,0,31})*catchEdge);
        float spread=bump(35.576f,35.726f,35.835f,35.918f,reach);
        for(int j=0;j<=3;j++)
            p.finger[0][4][j].xyz-=page.z*spread*(2.1f+8.09f*j);
        Gesture(p,1).shift(-page.x*(34*bump(36.087f,36.251f,36.421f,36.733f,turn)));
        aim(FELIX,page.at({0,114,0}),.052f,-.138f,.84f*bump(34.04f,34.452f,36.137f,36.687f,t),
            .971f*bump(33.98f,34.289f,35.996f,36.316f,t));
        aim(FELIX,a.eyes(JUNE),.063f,.016f,.79f*bump(36.167f,36.682f,37.887f,38.387f,t),
            .954f*bump(36.024f,36.299f,37.994f,38.219f,t));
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
