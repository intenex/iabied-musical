#pragma once
#include "gesture.hpp"

namespace jf::studio {
// Uncurl a fingertip about its own knuckles. A straight blend of the
// end positions would pull the tips back through the distal joints.
inline void open(Gesture& hand,int finger,float amount,V direction){
    auto& digit=hand.finger[finger];
    V aim=unit(hand.wrist.dir(direction)),from=digit[0].xyz,anchor=from;
    for(int j=1;j<4;j++){
        V prev=digit[j].xyz,d=prev-from;
        V a=unit(mix(unit(d),aim,amount));
        anchor+=a*len(d);
        digit[j].xyz=anchor;
        from=prev;
    }
}
// Pose a hand relative to a contact point on a moving character. The
// envelope of the arm's swing is wider than the path of the fingertips.
inline void touch(Gesture& hand,Frame target,int digit,int k,float weight,V arc,V pole){
    V tip=hand.wrist.local(hand.finger[digit][k].xyz);
    target.o+=arc*(4*(1-weight))-target.dir(tip);
    auto rest=hand.wrist;
    V bent=rest.z-unit(rest.o-hand.elbow.o);
    hand.solve(target,weight,pole);
    // During the arc follow the forearm instead of interpolating between
    // opposite wrist directions, which might take the palm behind the elbow.
    V forward=unit(hand.wrist.o-hand.elbow.o)+bent*(1-weight);
    auto swing=unit(mix(forward,target.z,ss(.55f,.985f,weight)));
    auto normal=unit(mix(rest.y,target.y,ss(.105f,.964f,weight)));
    hand.move(Frame::look(hand.wrist.o,swing,normal),0);
}
inline void manners(Pose& p,Role id,float t){
    auto head=p.bone[HEAD],torso=p.bone[CHEST];
    Frame skull=p.skull(id);
    if(id==JUNE){
        float w=bump(.408f,1.517f,2.156f,2.994f,t);
        if(w==0)return;
        Gesture hand(p,0);
        float stroke=ss(1.476f,2.234f,t);
        float u=ss(.79f,1.416f,t);
        open(hand,0,.38f*u,V{-.08f,-.1f,1});
        open(hand,1,.779f*u,V{.01f,-.067f,1});
        open(hand,2,.703f*u,V{.12f,-.096f,1});
        open(hand,3,.56f*u,V{.18f,-.195f,1});
        open(hand,4,.491f*u,V{-.08f,-.301f,1});
        V point=skull.at(V{93.5f+6.2f*stroke,17-11*stroke+10*sinf(pi*stroke),37-42*stroke});
        auto goal=Frame::look(point,head.dir({-.169f,.854f,-.522f-stroke*.187f}),
                                   head.dir({.93f,0,.377f}));
        touch(hand,goal,0,3,w,V{28,13,134},V{.389f,-1,.113f});
        p.fringe+=w*V{.19f,1.21f,-9.12f*stroke};
    }else if(id==FELIX){
        float w=bump(16.141f,16.922f,18.274f,19.069f,t);
        if(w==0)return;
        Gesture hand(p,1);
        float think=ss(16.989f,17.803f,t);
        open(hand,0,.38f*w,V{0,-.087f,1});
        open(hand,1,(.667f-.595f*think)*w,V{0,-.052f,1});
        V point=skull.at({-17+14*think,-86-8*think,80.6f+1.61f*think});
        auto goal=Frame::look(point,head.dir({.677f,.776f,.134f}),head.dir({-.42f,.151f,1}));
        touch(hand,goal,0,3,w,V{-23,9,161},V{-.237f,-1,.243f});
    }else if(id==ADA){
        for(int j=0;j<2;j++){
            Gesture hand(p,j);
            float s=j?-1:1;
            // Grip the webbing just above the two sliders. The weight on
            // the shoulders changes hands as she looks up.
            float u=t<5?t-.28f*j:t-16-.27f*(1-j);
            float w=t<5?ss(.18f,.884f,u):ss(3.06f,2.273f,u);
            float ride=t<5?bump(1.703f,2.033f,2.136f,2.597f,u):bump(.42f,.804f,.954f,1.631f,u);
            if(w==0)continue;
            open(hand,1,.185f*w,V{0,0,1});
            open(hand,2,.24f*w,V{0,0,1});
            open(hand,3,.342f*w,V{0,0,1});
            V point=torso.at({s*51,41-17*ride-9*j,96.6f+ride*1.13f});
            auto goal=Frame::look(point,torso.dir({-s*.841f,.42f,.073f}),torso.dir({.23f*s,.028f,1}));
            touch(hand,goal,0,3,w,V{s*17,1,109},V{s*1,-.782f,.658f});
            p.lagX+=s*ride*1.7f;
            p.lagY+=2.31f*ride;
        }
    }
}
} // namespace jf::studio
