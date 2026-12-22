#pragma once
#include "figure.hpp"

namespace jf::figure {
// The places on a performer worth testing, each with the thickness of flesh round it.
template<class F> void touching(const Pose& p,int who,F&& f){
    const float k=who==ADA?.66f:1;
    static const char* names[2][6]={{"l upper","l elbow","l forearm","l hand","l knee","l foot"},{"r upper","r elbow","r forearm","r hand","r knee","r foot"}};
    f("hips",p.bone[HIPS].at({0,0,-60*k}),70*k);f("back",p.bone[CHEST].at({0,0,-50*k}),70*k);f("head",p.bone[HEAD].at({0,20*k,-10*k}),95*k);
    for(int i=0;i<2;i++){
        V u=p.bone[i?UPPER_R:UPPER_L].o,e=p.bone[i?ELBOW_R:ELBOW_L].o,w=p.bone[i?WRIST_R:WRIST_L].o;auto& n=names[i];
        f(n[0],mix(u,e,.5f),44*k);f(n[1],e,38*k);f(n[2],mix(e,w,.5f),34*k);f(n[2],w,24*k);
        for(auto& digit:p.finger[i])for(int q=0;q<4;q++)f(n[3],digit[q].xyz,8*k);
        V h=p.bone[i?THIGH_R:THIGH_L].o,kn=p.bone[i?KNEE_R:KNEE_L].o;const Frame& foot=p.bone[i?FOOT_R:FOOT_L];
        f(n[4],kn,55*k);f(n[4],mix(h,kn,.6f),60*k);f(n[5],foot.at({0,-40*k,120*k}),12*k);f(n[5],foot.at({0,-40*k,-40*k}),20*k);
    }
}
}
