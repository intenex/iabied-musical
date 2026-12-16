#pragma once
#include "gesture.hpp"
#include "grip.hpp"

namespace jf {
// Her right hand runs along the edge of the table. The other hand is
// parked behind the laptop, leaving the path to the spoon clear.
inline void microphone(Action& a,bool encore){
    Pose& j=a.actor[JUNE];
    auto& p=a.prop[SPOON].model;
    float t=a.time;
    float reach=encore?1:ss(27.338f,28.324f,t);
    if(!encore){
        float rest=ss(27.304f,28.083f,t);
        if(rest>0){
            Gesture arm(j,0);
            Frame brace=Frame::look({-497,669,16},V{.972f,.0072f,.143f});
            arm.solve(brace,rest,V{.11f,-1,-.51f});
            arm.rest(brace,rest);
        }
    }
    if(reach<=0)return;
    float lift=encore?1:ss(28.423f,29.277f,t);
    float turn=encore?1:ss(28.481f,29.166f,t);
    float ring=encore?0:bell((t-29.245f)/.232f);
    float finish=encore?0:bell((t-31.17f)/.397f);
    float retreat=encore?ss(1.37f,2.642f,t):ss(31.591f,32.47f,t);
    Frame body=j.bone[CHEST];
    V front=unit(body.z*V{1,0,1}),left=cross(Y,front);
    V mouth=j.skull(JUNE).at({0,Head(JUNE).mouthY,84});
    V center=mouth+front*(94-15*ring+23*finish)-left*49-Y*(39+6*ring+7*finish);
    // She still has the improvised microphone when the neighbour knocks.
    if(encore)center=mix(V{-491,1005,214},V{-425,851,291},retreat);
    else center=mix(center,V{-481,975,198},retreat);
    center+=Y*(5*sinf(t*5.47f)+11*ring);
    V axis=unit(Y-front*(.254f+.078f*ring-(encore?1.014f:.43f)*retreat)+left*.18f);
    Frame goal=Frame::look(center,axis,-left+front*.23f).offset({0,-13,-50});
    if(!encore){
        auto qa=simd_quaternion(simd_matrix(p.x,p.y,p.z));
        auto qb=simd_quaternion(simd_matrix(goal.x,goal.y,goal.z));
        auto q=simd_slerp(qa,qb,turn);
        V arc=mix(p.o,goal.o,lift)+V{-35,44,21}*sinf(lift*pi);
        goal={arc,simd_act(q,X),simd_act(q,Y),simd_act(q,Z)};
    }
    p=goal;
    Gesture hand(j,1);
    float pivot=Grip::swivel(t,encore);
    Frame hold=goal*Grip::microphonePalm(pivot);
    if(!encore)hold.o.y+=57*bump(27.31f,27.789f,27.947f,28.293f,t);
    hand.solve(hold,reach,V{-.37f,-1,.569f});
    float close=encore?1:ss(28.224f,28.44f,t);
    if(close<=0)return;
    p.o+=(hand.wrist.o-hold.o)*close;
    Grip grip(j,p,1,{});
    grip.amount=close;
    grip.spoon(encore?0:ss(28.613f,28.47f,t),pivot);
}
} // namespace jf
