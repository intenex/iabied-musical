#pragma once
#include "performance.hpp"
#include "gesture.hpp"

namespace jf {
// A soft folded vest and the hand that settles onto it share the same
// surface. All measurements here are local to the cardboard box.
struct Fleece {
    float press=0;
    static Frame fold(){return Frame{{89,145,-6}}.turn(Y,-.03f);}
    static float signedRoot(float x){return copysignf(sqrtf(fabsf(x)),x);}
    V cloth(int i,float a,float z)const{
        float b=23+40*i,x=signedRoot(sinf(a)),h=signedRoot(cosf(a));
        float v=z/228+.5f;
        float end=ramp(97,117,fabsf(z));
        float roll=root(1-sq(end));
        float rip=1.83f*sinf(4*a+v*4+i)+1.26f*sinf(a*8-v*2)+.91f*sinf(.126f*z+3*a);
        float load=press*ss(0,2,i)*ss(-.6f,.7f,h)*bell((72*x-12)/69,(z-38)/83);
        return {(74-i)*x*(.93f+.07f*roll)+rip*.26f,
                 b+21.75f*h*roll+10*(1-x*x)+rip-7.6f*load,
                 z*(1-.032f*sq(x))};
    }
    V top(float x,float z)const{
        float u=std::clamp(x/72,-1.f,1.f);
        return cloth(2,asinf(copysignf(u*u,u)),std::clamp(z/(1-.032f*sq(u)),-117.f,117.f));
    }
};
inline void liftBox(Action& a,bool opening){
    auto& j=a.actor[JUNE];
    if(!a.prop[BOX].visible||!j.visible)return;
    auto& box=a.prop[BOX].model;
    float t=a.time-(opening?10.622f:0);
    if(t<28.82f){
        // Take the weight first on the left forearm. Ease down on the
        // exhale, adjust once while he reads, then draw it in to set down.
        float carry=bump(1.32f,2.22f,26.78f,27.72f,t);
        float set=bump(3.56f,4.21f,26.54f,27.34f,t);
        float shrug=bell((t-5.856f)/.531f);
        float sigh=bump(6.06f,7.22f,9.42f,10.64f,t);
        float shift=bump(11.23f,12.37f,17.22f,18.39f,t);
        float slip=bump(15.27f,17.71f,17.86f,18.39f,t);
        float strain=bump(18.28f,19.47f,21.84f,22.72f,t);
        float hold=bump(22.12f,22.67f,24.13f,25.11f,t);
        float reset=bell((t-18.276f)/.163f);
        float breath=1.72f*sinf(1.71f*t)+.87f*cosf(3.76f*t-.6f);
        float y=-4*set+10*shrug-19*sigh+8*shift-21*slip+15*reset-14*strain+12*hold+breath;
        float x=4*set+8*sigh+19*shift-5*reset-13*strain-9*hold;
        float roll=-.011f*set-.029f*sigh+.049f*shift-.033f*strain+.014f*hold+.007f*breath;
        float pitch=.027f*set+.011f*sigh+.008f*shift-.022f*strain+.002f*breath;
        Frame old=box;
        box=box.offset({x*carry,y*carry,(9*sigh+15*shift+6*hold)*carry})
               .turn(Z,roll*carry).turn(X,pitch*carry);
        for(int h:{0,1}){
            Gesture hand(j,h);auto src=hand.wrist;
            auto direction=[&](V v){return box.dir({dot(old.x,v),dot(old.y,v),dot(old.z,v)});};
            hand.move({box.at(old.local(src.o)),direction(src.x),direction(src.y),direction(src.z)},.64f);
            auto& shoulder=j.bone[h?UPPER_R:UPPER_L].o;
            shoulder.y+=carry*(.23f*y+(h?-.16f:.16f)*x);
            // On the larger shoulder rolls her nearer hand rides up the
            // side. Keep some elbow flex so the cuff clears the top rim.
            V w=box.local(hand.wrist.o);
            float takeUp=ss(311,388,len(shoulder-hand.wrist.o))*ss(28.82f,28.533f,t);
            float height=std::clamp(197-w.y,0.f,49.f);
            float draw=std::clamp(141-w.z,0.f,22.f);
            hand.shift(box.dir({h?3.25f:-3.25f,height,draw})*takeUp);
        }
        V lean=carry*V{-.231f*x,.182f*y,.124f*y};
        j.bone[CHEST].o+=lean;
        j.bone[NECK].o+=lean;
        j.bone[HEAD].o+=lean;
    }
    if(t>28.56f&&t<36.26f){
        float up=ss(28.58f,29.387f,t),off=ss(35.217f,36.25f,t);
        float reach=up*(1-off);
        float arc=sinf(pi*reach);
        float smooth=bump(30.49f,31.16f,33.97f,35.19f,t);
        a.velvet=bump(29.19f,29.54f,35.09f,35.39f,t)*(.79f+.21f*smooth);
        float keep=bump(29.26f,29.48f,35.14f,35.46f,t);
        Gesture hand(j,1);
        Frame cloth=box*Fleece::fold();
        Frame wrist=cloth.offset({17-6*smooth,156-5*a.velvet,109-21*smooth}).turn(Y,pi-.048f);
        hand.rest(wrist,reach);
        // Arc over the rim before pronating. Delay the four pads a little
        // past the heel so they spread across the cloth in succession.
        hand.shift(arc*V{-47,166,-88});
        hand.elbow.o+=V{-31,13,-43}*reach;
        Fleece vest{a.velvet};
        for(int d=0;d<5;d++)for(int k=1;k<=3;k++){
            auto& q=hand.finger[d][k];
            V p=cloth.local(q.xyz);
            auto surface=vest.top(p.x,p.z);
            float zip=6.7f*bell((p.x+26)/9);
            float floor=surface.y+q.w+zip;
            float space=k==3?-1.41f:k==2?3.3f:11.67f;
            if(d==4)space*=.32f;
            p.y=mix(p.y,floor+space,keep*(d<4?ss(29.208f+.013f*d,29.402f+.018f*d,t):1));
            q.xyz=cloth.at(p);
        }
    }
}
} // namespace jf
