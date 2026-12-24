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
// At the window Felix stood with his hip against the end of the counter, and both had an arm through the sill. They stand a hand's
// breadth clear: `from` and `to` are the frames in which he walks round to there, 0 where they stand there from the start.
inline void standClear(Take& take){
    struct Spot {const char* id;Role who;int from,to;V clear;};
    constexpr Spot SPOTS[]={
        {"06",FELIX,20,42,{-80,0,78}},{"06~learn-values",FELIX,0,0,{-80,0,78}},
        {"06",JUNE,0,0,{0,0,38}},{"06~learn-values",JUNE,0,0,{0,0,38}},{"18",FELIX,0,0,{0,0,75}},{"18~enforce",FELIX,0,0,{0,0,70}}};
    for(auto& spot:SPOTS)if(take.id==spot.id)for(int i=spot.from;i<int(take.frames.size());i++){
        auto& p=take.frames[i].actor[spot.who];if(!p.visible)continue;
        V d=spot.clear*(spot.to?ss(float(spot.from),float(spot.to),float(i)):1.f);
        for(auto& b:p.bone)b.o+=d;
        for(auto& hand:p.finger)for(auto& digit:hand)for(auto& q:digit)q.xyz+=d;
    }
}
// Off camera, one of them steps out of the other's shot: Felix's sandwich hung in the edge of June's close-ups with nobody to be seen
// holding it, his elbow filled a corner, the back of his head half the picture,
// and June's pointing hand flashed past the lens. `from` and `to` are the cuts, so nobody sees them
// move. More than 400 mm away, or the shutter smears them across the cut. Runs last: all eyes stay where that person really is.
inline void outOfFrame(Take& take){
    struct Cheat {const char* id;Role who;float from,to;V away;vector<Item> holds;};
    static const Cheat CHEATS[]={{"03",FELIX,25.567f,37.7f,{30,0,-430},{SANDWICH}},{"03",FELIX,39.433f,45.533f,{30,0,-430},{SANDWICH}},
        {"03~look-inside",FELIX,4,10.433f,{30,0,-430},{SANDWICH}},{"03~look-inside",FELIX,12.167f,15.833f,{30,0,-430},{SANDWICH}},
        {"05",FELIX,47.433f,52.967f,{30,0,-430},{CARTON,SPOON}},{"08",JUNE,25.2f,27.467f,{0,-700,0},{}},
        {"06",FELIX,12.8f,15.5f,{0,-900,0},{}}};
    for(auto& c:CHEATS)if(take.id==c.id)for(auto& a:take.frames)if(a.time>c.from-.02f&&a.time<c.to+.02f){
        auto& p=a.actor[c.who];
        for(auto& b:p.bone)b.o+=c.away;
        for(auto& hand:p.finger)for(auto& digit:hand)for(auto& q:digit)q.xyz+=c.away;
        for(Item i:c.holds)a.prop[i].model.o+=c.away;
    }
}
// On her way to the light switch and back, June's recorded path cuts the corner of the sideboard. Carry her
// round it, before her steps are planned (gait.hpp). `stands` is where both feet stay put at the switch.
inline void roundTheSideboard(Take& take){
    struct Trip {const char* id;int from,to;float click;};
    constexpr Trip TRIPS[]={{"10",1327,1351,44.75f},{"13",106,162,4.12f}};
    constexpr float ROOM=315;                       // mm from the middle of her hips to the wood
    constexpr float FRONT=-1676,END=133;            // solids.hpp
    for(auto& trip:TRIPS)if(take.id==trip.id){
        const int n=int(take.frames.size()),A=std::max(0,trip.from-60),B=std::min(n-1,trip.to+60);
        vector<V> need(n,V{}),wide(n,V{}),soft(n,V{});
        for(int i=A;i<=B;i++){
            V h=take.frames[i].actor[JUNE].bone[HIPS].o;
            V d{h.x-std::min(h.x,FRONT),0,h.z-std::max(h.z,END)}; // from the nearest point of the wood to her
            float gap=len(d);
            if(gap>1&&gap<ROOM)need[i]=d*(ROOM/gap-1);
            else if(gap<=1)need[i]=h.x-FRONT>END-h.z?V{FRONT+ROOM-h.x,0,0}:V{0,0,END-ROOM-h.z};
        }
        const V there=need[(trip.from+trip.to)/2];
        for(int i=trip.from-3;i<=trip.to+3;i++)need[i]=there;
        for(int i=A;i<=B;i++)for(int k=-5;k<=5;k++){V v=need[std::clamp(i+k,0,n-1)];if(len(v)>len(wide[i]))wide[i]=v;}
        for(int i=trip.from-8;i<=trip.to+8;i++)wide[i]=there;
        for(int i=A;i<=B;i++){V sum{};float all=0;for(int k=-8;k<=8;k++){float f=bell(k/3.6f);sum+=wide[std::clamp(i+k,0,n-1)]*f;all+=f;}soft[i]=sum/all;}
        for(int i=A;i<=B;i++){
            auto& p=take.frames[i].actor[JUNE];if(!p.visible||len(soft[i])<.2f)continue;
            const float u=take.frames[i].time-trip.click,touch=ss(-.72f,-.2f,u)*ss(.7f,.2f,u);
            for(auto& b:p.bone)b.o+=soft[i];
            for(auto& hand:p.finger)for(auto& digit:hand)for(auto& q:digit)q.xyz+=soft[i];
            if(touch>0){ // the finger stays on the switch
                Gesture g(p,1);Frame to=g.wrist;to.o-=soft[i]*touch;
                g.solve(to,1,g.elbow.o-soft[i]*touch*.5f-.5f*(p.bone[UPPER_R].o+g.wrist.o));
            }
        }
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
