#pragma once
#include "gesture.hpp"

namespace jf {
// The parts of the kitchen a person can bump into (interior.hpp), as boxes in millimetres.
struct Solid {
    const char* name;V low,high;
    // How far inside the box a point is; negative outside.
    float depth(V p)const{V a=p-low,b=high-p;return std::min({a.x,a.y,a.z,b.x,b.y,b.z});}
};
inline const vector<Solid>& solids(){
    static const vector<Solid> all{
        {"cooker",{940,0,-2320},{1600,921,-1668}},
        {"counter",{-60,0,-2320},{940,900,-1682}},
        {"fridge",{1616,0,-2320},{2284,1864,-1616}},
        {"window",{-1733,0,-2320},{-60,914,-2112}},
        {"wall",{-2150,0,-2420},{2350,2600,-2300}},
        {"sideboard",{-2150,0,133},{-1676,904,1379}}}; // by the light switch
    return all;
}
// An arm that would swing through the furniture goes round it: out into the room, or up onto the worktop,
// one way for each stretch, and it starts to give way before it gets there. `moved(who,hand)` then keeps the arm off the body.
template<class F> void aroundFurniture(Take& take,F&& moved){
    const int n=int(take.frames.size()),EARLY=6;
    constexpr int WAYS=5;
    const V ways[WAYS]={Z,Y,X,-X,-Z};const float liking[WAYS]={.8f,1,1.3f,1.3f,1}; // into the room, up, along the front, back from its end
    for(int who=0;who<4;who++)for(int h=0;h<2;h++){
        const int U=h?UPPER_R:UPPER_L;
        vector<V> push(n,V{});
        for(auto& s:solids()){
            vector<std::array<float,WAYS>> need(n,std::array<float,WAYS>{});vector<char> in(n,0);
            for(int i=0;i<n;i++){
                auto& p=take.frames[i].actor[who];if(!p.visible)continue;
                V e=p.bone[U+1].o,w=p.bone[U+2].o;
                auto test=[&](V at,float round){
                    if(s.depth(at)+round<6)return;in[i]=1;
                    const float out[WAYS]={s.high.z-at.z,s.high.y-at.y,s.high.x-at.x,at.x-s.low.x,at.z-s.low.z};
                    for(int k=0;k<WAYS;k++)need[i][k]=fmaxf(need[i][k],out[k]+round);
                };
                test(e,44);test(mix(e,w,.5f),40);test(w,30);
                for(auto& digit:p.finger[h])for(int q=1;q<4;q++)test(digit[q].xyz,11);
                // A hand that is busy with something knows where it is.
                V palm=.5f*(w+p.finger[h][2][1].xyz);
                for(int k=0;k<COUNT;k++)if(take.frames[i].prop[k].visible&&len(palm-take.frames[i].prop[k].model.o)<230)in[i]=0;
            }
            for(int i=0;i<n;i++)if(in[i]){
                int to=i;for(int j=i;j<n&&j-to<=15;j++)if(in[j])to=j;
                float cost[WAYS]={};for(int j=i;j<=to;j++)if(in[j])for(int k=0;k<WAYS;k++)cost[k]=fmaxf(cost[k],need[j][k]*liking[k]);
                int way=int(std::min_element(cost,cost+WAYS)-cost);
                if(cost[way]/liking[way]>14)for(int j=i;j<=to;j++)if(in[j])push[j]+=ways[way]*need[j][way];
                i=to;
            }
        }
        // Widen each push, then round it off: full where it is needed, gone within half a second.
        vector<V> wide(n,V{}),soft(n,V{});bool any=false;
        for(int i=0;i<n;i++){
            for(int k=-EARLY;k<=EARLY;k++){V v=push[std::clamp(i+k,0,n-1)];if(len(v)>len(wide[i]))wide[i]=v;}
            any|=len(wide[i])>0;
        }
        if(!any)continue;
        for(int i=0;i<n;i++){V sum{};float all=0;for(int k=-12;k<=12;k++){float f=bell(k/5.5f);sum+=wide[std::clamp(i+k,0,n-1)]*f;all+=f;}soft[i]=sum/all;}
        for(int i=0;i<n;i++){
            auto& p=take.frames[i].actor[who];if(!p.visible||len(soft[i])<.3f)continue;
            Gesture g(p,h);Frame to=g.wrist;to.o+=soft[i];
            V middle=.5f*(p.bone[U].o+g.wrist.o);
            g.solve(to,1,g.elbow.o+soft[i]*.5f-middle);
        }
        moved(who,h);
    }
}
// Where an elbow can hang. 0 is down, a little out and back; + lifts it out to the side, - brings it
// across the belly. A shoulder allows about -20 to 105 degrees. Past that the elbow comes back round
// to its easy place, on a path that never flips, and the hand and shoulder stay where they are.
struct Hang {V axis,down,side;float angle,sure;};
inline Hang elbowHang(const Pose& p,int h){
    const int U=h?UPPER_R:UPPER_L;auto& c=p.bone[CHEST];V a=p.bone[U].o,e=p.bone[U+1].o-a;
    Hang k;k.axis=unit(p.bone[U+2].o-a);V out=c.x*(h?-1.f:1.f);
    auto across=[&](V v){return v-k.axis*dot(v,k.axis);};
    V d=across(-1*c.y+.35f*out-.25f*c.z);k.sure=len(d);k.down=unit(d,out);
    k.side=cross(k.axis,k.down);if(dot(k.side,out)<0)k.side=-1*k.side;
    V r=across(e);k.sure*=len(r);k.angle=atan2f(dot(r,k.side),dot(r,k.down));
    return k;
}
inline void naturalElbows(Take& take){
    constexpr float IN=-20*deg,UP=105*deg,EASY=32*deg;
    const int n=int(take.frames.size());
    for(int who=0;who<4;who++)for(int h=0;h<2;h++){
        auto actor=[&](int i)->Pose&{return take.frames[i].actor[who];};
        vector<float> move(n,0),sure(n,0);bool any=false;
        for(int i=0;i<n;i++)if(actor(i).visible){
            auto k=elbowHang(actor(i),h);float to=k.angle;
            if(to>UP)to=mix(UP,EASY,(to-UP)/(pi-UP));
            else if(to<IN)to=mix(IN,EASY,(IN-to)/(pi+IN));
            move[i]=to;sure[i]=k.sure+.1f;any|=to!=k.angle;
        }
        if(!any)continue;
        // The new angle never wraps, so it can be smoothed as a plain number.
        vector<float> need(n,0),soft(n,0);
        for(int i=0;i<n;i++)if(actor(i).visible&&fabsf(move[i]-elbowHang(actor(i),h).angle)>.01f)
            for(int j=-14;j<=14;j++)if(i+j>=0&&i+j<n)need[i+j]=fmaxf(need[i+j],ss(15,5,abs(j)));
        for(int i=0;i<n;i++)if(need[i]>0&&actor(i).visible){
            float sum=0,all=0;
            for(int j=-9;j<=9;j++)if(i+j>=0&&i+j<n&&actor(i+j).visible&&len(actor(i+j).bone[HIPS].o-actor(i).bone[HIPS].o)<400){float f=bell(j/4.2f)*sure[i+j];sum+=move[i+j]*f;all+=f;}
            soft[i]=mix(move[i],sum/all,need[i]);
        }
        const int U=h?UPPER_R:UPPER_L;
        for(int i=0;i<n;i++)if(need[i]>0&&actor(i).visible){
            auto& b=actor(i).bone;auto k=elbowHang(actor(i),h);V a=b[U].o,e=b[U+1].o-a;
            V along=k.axis*dot(k.axis,e);float r=len(e-along);
            b[U+1].o=a+along+r*(cosf(soft[i])*k.down+sinf(soft[i])*k.side);
        }
    }
}
// Several passes above may each have moved an elbow. Where that leaves it jumping, it swings through instead; hand and shoulder stay put.
inline void calmElbows(Take& take){
    const int n=int(take.frames.size());
    for(int who=0;who<4;who++)for(int h=0;h<2;h++){
        const int U=h?UPPER_R:UPPER_L;auto actor=[&](int i)->Pose&{return take.frames[i].actor[who];};
        auto joined=[&](int i){return i>0&&i<n&&actor(i).visible&&actor(i-1).visible&&len(actor(i).bone[HIPS].o-actor(i-1).bone[HIPS].o)<140;};
        for(int round=0;round<3;round++){
            vector<float> jump(n,0),need(n,0);vector<V> pole(n,V{});bool any=false;
            for(int i=0;i<n;i++){
                if(!actor(i).visible)continue;auto* b=&actor(i).bone[U];V line=unit(b[2].o-b[0].o),d=b[1].o-b[0].o;pole[i]=d-line*dot(line,d);
                if(joined(i)&&joined(i+1))jump[i]=ss(17,30,len(actor(i+1).bone[U+1].o-2*b[1].o+actor(i-1).bone[U+1].o)-.7f*len(actor(i+1).bone[U+2].o-2*b[2].o+actor(i-1).bone[U+2].o));
                any|=jump[i]>0;
            }
            // The drawn arms are longer than these, so an arm that is straight here still has an elbow there: watch the way it points too.
            for(int i=1;i+1<n;i++)if(joined(i)&&joined(i+1)){
                float turn=90*len(unit(pole[i+1])-2*unit(pole[i])+unit(pole[i-1]))-.7f*len(actor(i+1).bone[U+2].o-2*actor(i).bone[U+2].o+actor(i-1).bone[U+2].o);
                jump[i]=fmaxf(jump[i],ss(17,30,turn));any|=jump[i]>0;
            }
            if(!any)break;
            for(int i=0;i<n;i++)for(int k=-9;k<=9;k++)if(i+k>=0&&i+k<n)need[i]=fmaxf(need[i],jump[i+k]*ss(9.5f,4,abs(k)));
            for(int i=0;i<n;i++)if(need[i]>.01f){
                V sum=pole[i];
                for(int way:{-1,1})for(int k=1;k<=8;k++){int j=i+way*k;if(!joined(way>0?j:j+1))break;sum+=pole[j]*bell(k/3.8f);}
                Gesture g(actor(i),h);g.solve(g.wrist,1,mix(pole[i],sum/len(sum)*len(pole[i]),need[i]));
            }
        }
    }
}
// The same for the fingers: where a grip begins or ends in a single frame, the hand opens or closes over a few.
inline void calmFingers(Take& take){
    constexpr float POP=26,FULL=48; // millimetres per frame per frame at a fingertip, seen from the wrist
    const int n=int(take.frames.size());
    using Shape=std::array<V,20>;
    for(int who=0;who<4;who++)for(int h=0;h<2;h++){
        auto actor=[&](int i)->Pose&{return take.frames[i].actor[who];};
        const int W=h?WRIST_R:WRIST_L;
        for(int round=0;round<3;round++){
            vector<Shape> shape(n);vector<float> need(n,0);bool any=false;
            for(int i=0;i<n;i++)if(actor(i).visible)for(int d=0;d<5;d++)for(int k=0;k<4;k++)shape[i][d*4+k]=actor(i).bone[W].local(actor(i).finger[h][d][k].xyz);
            for(int i=1;i+1<n;i++){
                if(!actor(i-1).visible||!actor(i).visible||!actor(i+1).visible)continue;
                float worst=0;for(int d=0;d<5;d++){int k=d*4+3;worst=fmaxf(worst,len(shape[i+1][k]-2*shape[i][k]+shape[i-1][k]));}
                float w=ss(POP,FULL,worst);if(w<=0)continue;any=true;
                for(int j=-6;j<=6;j++)if(i+j>=0&&i+j<n)need[i+j]=fmaxf(need[i+j],w*ss(6.5f,2,abs(j)));
            }
            if(!any)break;
            for(int i=0;i<n;i++)if(need[i]>.01f&&actor(i).visible)for(int q=0;q<20;q++){
                V sum{};float all=0;
                for(int j=-5;j<=5;j++)if(i+j>=0&&i+j<n&&actor(i+j).visible){float f=bell(j/2.6f);sum+=shape[i+j][q]*f;all+=f;}
                auto& to=actor(i).finger[h][q/4][q%4];
                to.xyz=actor(i).bone[W].at(mix(shape[i][q],sum/all,need[i]));
            }
        }
    }
}
}
