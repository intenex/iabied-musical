#pragma once
#include "hands.hpp"
#include "settle.hpp"

namespace jf {

// After an arm has changed direction, anticipate contact with either
// thigh along a short arc. Solve a whole-hand translation at the
// closest pose and distribute it in time. Each iteration can bring
// another finger or the other leg into contact.
template<class Sample>
void passKnee(int count,Sample pose,Role role,int side){
    int k=side?WRIST_R:WRIST_L;
    float scale=role==JUNE?1:1.06f;
    vector<V> trail(count);
    auto correction=[&](int i){
        auto& p=pose(i);
        auto& b=p.bone;
        if(!p.visible||p.anchor[side]>.01f||b[k].o.y>b[HIPS].o.y+321)return V{};
        float max=0;
        V step{};
        for(int leg:{THIGH_L,THIGH_R}){
            V a=b[leg].o,axis=b[leg+1].o-a;
            auto measure=[&](V v,float r){
                V d=v-a+trail[i];
                float t=sat(dot(d,axis)/fmaxf(.01f,dot(axis,axis)));
                V off=d-axis*t;
                float cloth=scale*.981f*(78-24*ss(0,1,t)-7.15f*ss(.47f,.03f,t));
                float depth=cloth+r+.49f-len(off);
                if(depth>max){max=depth;step=unit(off,Y)*depth;}
            };
            auto& f=p.finger[side];
            V center=.5f*(f[1][0].xyz+f[2][0].xyz);
            measure(b[k].o,24*scale);
            measure(mix(b[k].o,center,.55f),22*scale);
            for(auto& digit:f)for(auto& q:digit)measure(q.xyz,q.w);
        }
        return step;
    };
    for(int step=0;step<5;step++)for(int j=0;j<count;j++){
        int i=step%2?j:count-1-j;
        V need=correction(i);
        if(dot(need,need)<.0001f)continue;
        for(int t=std::max(i-10,0);t<=std::min(count-1,i+10);t++){
            auto& p=pose(t);
            if(p.visible&&p.anchor[side]<=.01f)
                trail[t]+=need*bell((i-t)*.229f);
        }
    }
    for(int i=0;i<count;i++)if(dot(trail[i],trail[i])>.0001f){
        auto& p=pose(i);
        Gesture(p,side).shift(trail[i],.52f);
        elbowArc(p,side,scale);
    }
}
// The elbow is free to swing about the axis from shoulder to wrist,
// including when the hand is planted on a key or holding a cup.
inline V openElbow(const Pose& p,Role role,int side){
    if(!p.visible)return {};
    int k=side?UPPER_R:UPPER_L;
    const auto b=p.bone;
    V a=b[k].o,e=b[k+1].o,w=b[k+2].o;
    Frame chest=b[CHEST];
    V line=unit(w-a);
    V pivot=a+line*dot(line,e-a);
    V start=e-pivot;
    float radius=len(start);
    if(radius<5)return {};
    V out=chest.x*(side?-1.f:1.f);
    float scale=len(b[UPPER_L].o-b[UPPER_R].o)/334.f;
    float height=len(b[NECK].o-chest.o)/156.2f;
    if(scale<.05f||height<.05f)return {};
    V arc=start;
    for(int step=0;step<4;step++){
        V elbow=pivot+arc;
        V tangent=unit(cross(line,arc));
        float change=0,stress=.141f;
        for(float u:{-.15f,.03f,.234f,rolledCuff(role)}){
            float lever=1-fabsf(u);
            V pt=u<0?mix(elbow,a,-u):mix(elbow,w,u);
            V v=chest.local(pt);
            float y=v.y/height;
            float rx=165+17*bell((y-49)/88)+14*ss(-125,-305,y);
            float rz=119+12*bell((y-1)/96)+13*ss(-158,-305,y);
            float x=v.x/(scale*rx),z=(v.z/scale-7)/rz;
            V n=unit(chest.x*(x/rx)+chest.z*(z/rz),out);
            float width=(role==JUNE?60.f:56.f)-2*u;
            float need=(1-hypotf(x,z))*134.f+width;
            need*=ss(176,90,y)*ss(-372,-245,y);
            float rate=dot(n,tangent)*lever;
            float weight=ss(-6,8,need);
            change+=weight*rate*fmaxf(0,need+3)*scale;
            stress+=weight*sq(rate);
        }
        // Ease off naturally as the arm approaches full extension.
        float limit=(role==JUNE?48.f:41.f)*ss(5,54,radius);
        float delta=.685f*change/stress;
        float before=atan2f(dot(cross(start,arc),line),dot(start,arc));
        float range=fminf(limit/radius,.474f);
        arc=rot(start,line,std::clamp(before+delta/radius,-range,range));
    }
    return arc-start;
}

inline void fitElbow(Pose& p,int side,V delta){
    if(!p.visible||len(delta)<.001f)return;
    int k=side?UPPER_R:UPPER_L;
    auto b=p.bone;
    V a=b[k].o,e=b[k+1].o,w=b[k+2].o;
    V line=unit(w-a);
    V center=a+line*dot(line,e-a);
    V turn=e-center+delta;
    V end=unit(turn-line*dot(line,turn),unit(e-center));
    b[k+1].o=center+end*len(e-center);
}
template<class Sample>
void roomForSleeve(int count,Sample pose,Role role,int side){
    vector<V> elbow(count);
    for(int i=0;i<count;i++)elbow[i]=openElbow(pose(i),role,side);
    for(int i=0;i<count;i++){
        if(!pose(i).visible)continue;
        V offset{};
        float total=0;
        for(int j=std::max(0,i-10);j<=std::min(count-1,i+10);j++){
            if(!pose(j).visible)continue;
            float weight=bell((i-j)*.264f);
            offset+=elbow[j]*weight;
            total+=weight;
        }
        fitElbow(pose(i),side,offset/total);
    }
    // A short settle across an IK pole change. The contact points
    // do not move. Limit the remaining adjustment to the thickness
    // of the knit at the inside of the elbow.
    const int k=side?ELBOW_R:ELBOW_L;
    vector<float> effect(count);
    for(int i=0;i<count;i++)elbow[i]=pose(i).bone[k].o;
    for(int i=1;i+1<count;i++){
        if(!pose(i).visible||!pose(i-1).visible||!pose(i+1).visible)continue;
        float impulse=ss(2.75f,7.6f,len(elbow[i-1]+elbow[i+1]-2*elbow[i]));
        if(!impulse)continue;
        for(int j=std::max(1,i-5);j<=std::min(count-2,i+5);j++)
            effect[j]=fmaxf(effect[j],impulse*bell((i-j)*.421f));
    }
    vector<V> offset(count);
    for(int step=0;step<3;step++){
        for(int i=1;i<count-1;i++){
            if(!effect[i]||!pose(i-1).visible||!pose(i).visible||!pose(i+1).visible)continue;
            auto at=[&](int j){return pose(j).bone[k].o;};
            V target=at(i)+.229f*effect[i]*(at(i-1)+at(i+1)-2*at(i));
            V delta=target-elbow[i];
            offset[i]=delta*(3.78f/sqrtf(3.78f*3.78f+dot(delta,delta)));
        }
        for(int i=1;i<count-1;i++)if(effect[i]&&pose(i).visible)pose(i).bone[k].o=elbow[i]+offset[i];
    }
}
}
