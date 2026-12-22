#pragma once
// Mr. Okafor goes home. The recorded exit covers the landing at a sprint; he is an old man in slippers at the end
// of a long day. The same turn and walk, taken slower, with shorter and lower steps.
#include "performance.hpp"

namespace jf {
// Scene 14: with the kettle on, June turned round with her back against the cooker and an arm inside it.
// She takes a step into the room as she turns, and sets off for the table from there.
inline void stepBack(Take& take){
    if(take.id!="14")return;
    for(auto& a:take.frames){
        auto& p=a.actor[JUNE];float s=ss(1.72f,2.55f,a.time)*ss(13.85f,12.95f,a.time);
        if(!p.visible||s<=0)continue;
        V d{0,0,135*s};
        for(auto& b:p.bone)b.o+=d;
        for(auto& hand:p.finger)for(auto& digit:hand)for(auto& q:digit)q.xyz+=d;
    }
}
inline void farewell(Take& take){
    if(take.id!="10")return;
    const int leaves=912;           // the frame before he starts to turn
    const float pace=.62f;          // of the recorded speed
    const float step=.52f;          // of the recorded step length
    const float lift=.55f,dip=.45f; // how high the slippers and how far down the hips go, of the recorded walk
    const auto raw=take.frames;const int n=int(raw.size());
    if(leaves>=n||!raw[leaves].actor[OKAFOR].visible)return;
    int last=leaves;while(last+1<n&&raw[last+1].actor[OKAFOR].visible)last++;
    const Pose& home=raw[leaves].actor[OKAFOR];const V flat{1,0,1};
    auto blend=[](const Frame& a,const Frame& b,float f){return Frame::look(mix(a.o,b.o,f),mix(a.z,b.z,f),mix(a.y,b.y,f));};
    for(int i=leaves;i<=last;i++){
        // Ease into the slower clock, so nothing changes speed as he starts.
        float t=float(i-leaves),u=leaves+(t<6?mix(1.f,pace,t/12)*t:mix(1.f,pace,.5f)*6+(t-6)*pace);
        int k=std::min(int(u),last-1);float f=std::min(u-k,1.f);
        const Pose &a=raw[k].actor[OKAFOR],&b=raw[k+1].actor[OKAFOR];
        Pose p=raw[i].actor[OKAFOR]; // his face and eyes stay on the clock of the scene
        for(int j=0;j<JOINTS;j++)p.bone[j]=blend(a.bone[j],b.bone[j],f);
        for(int h=0;h<2;h++)for(int d=0;d<5;d++)for(int q=0;q<4;q++)p.finger[h][d][q]=mix(a.finger[h][d][q],b.finger[h][d][q],f);
        V gone=p.bone[HIPS].o-home.bone[HIPS].o,shift=gone*flat*(step-1)-Y*(gone.y*(1-dip));
        V feet[2];
        for(int s=0;s<2;s++){
            int ankle=s?FOOT_R:FOOT_L;V d=p.bone[ankle].o-home.bone[ankle].o;
            feet[s]=d*flat*(step-1)-Y*(d.y*(1-lift));p.bone[ankle].o+=feet[s];
        }
        for(int j=0;j<JOINTS;j++)if(j!=FOOT_L&&j!=FOOT_R){
            bool knee=j==KNEE_L||j==KNEE_R;
            p.bone[j].o+=knee?mix(shift,feet[j==KNEE_R],.5f):shift;
        }
        for(auto& hand:p.finger)for(auto& digit:hand)for(auto& q:digit)q.xyz+=shift;
        take.frames[i].actor[OKAFOR]=p;
    }
}
}
