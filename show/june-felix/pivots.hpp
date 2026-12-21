#pragma once
#include "performance.hpp"

namespace jf {
// A corner in the walking path can put most of a turn into a single
// weight transfer. Spread just those turns over the neighbouring steps.
// Work in unwrapped yaw so the turn at the door crosses 180 degrees
// without shortening the line between the two hip sockets.
inline vector<float> pivotArc(const vector<float>& angle,float limit,float lead){
    int n=int(angle.size());
    auto low=angle,high=angle;
    vector<float> weight(n),delta(n);
    for(int i=1;i<n;i++){
        low[i]=fminf(low[i],low[i-1]+limit);
        high[i]=fmaxf(high[i],high[i-1]-limit);
        float bend=ss(.62f*limit,1.09f*limit,fabsf(angle[i]-angle[i-1]));
        if(bend==0)continue;
        for(int j=std::max(0,i-13);j<std::min(n,i+13);j++)
            weight[j]=fmaxf(weight[j],bend*ss(13,4,fabsf(j-i+.5f)));
    }
    for(int i=n-2;i>=0;i--){
        low[i]=fminf(low[i],low[i+1]+limit);
        high[i]=fmaxf(high[i],high[i+1]-limit);
    }
    for(int i=0;i<n;i++)if(weight[i]>0){
        float sum=0,total=0;
        for(int k=-10;k<=10;k++){
            int j=std::clamp(i+k,0,n-1);
            float w=bell((k-lead)/3.81f);
            sum+=w*((low[j]+high[j])*.5f-angle[i]);total+=w;
        }
        delta[i]=sum/total*weight[i];
    }
    return delta;
}

inline void pivotSteps(Take& take,const vector<Action>& raw,Role who){
    if(take.id=="20")return;
    auto pose=[&](int i)->Pose&{return take.frames[i].actor[who];};
    const int n=int(take.frames.size());
    for(int start=0;start<n;){
        if(!pose(start).visible){start++;continue;}
        int end=start+1;
        while(end<n&&pose(end).visible)++end;
        int count=end-start;
        vector<V> root(count);
        vector<float> hips(count),shoulders(count),weight(count);
        for(int i=0;i<count;i++){
            auto b=pose(start+i).bone;
            root[i]=b[HIPS].o;
            auto yaw=[&](Joint joint,vector<float>& arc){
                float a=atan2f(b[joint].z.x,b[joint].z.z);
                arc[i]=i?arc[i-1]+remainderf(a-arc[i-1],tau):a;
            };
            yaw(HIPS,hips);
            yaw(CHEST,shoulders);
        }
        // Keep the heel and toe contacts. The hands and the props have
        // their own trajectories. Let the pelvis round each sharp corner
        // and take the shock out of the bottom of a particularly fast step.
        for(int i=1;i<count-1;i++){
            V kick=root[i-1]+root[i+1]-2*root[i];
            float side=fmaxf(ss(5.1f,17.2f,hypotf(kick.x,kick.z)),ss(8,16,fabsf(kick.y)));
            if(side==0)continue;
            for(int j=std::max(0,i-9);j<=std::min(count-1,i+9);j++)
                weight[j]=fmaxf(weight[j],side*ss(10,3,abs(j-i)));
        }
        auto lower=pivotArc(hips,267.f*deg/take.fps,-.27f);
        auto upper=pivotArc(shoulders,231.f*deg/take.fps,.39f);
        for(int i=0;i<count;i++){
            auto b=pose(start+i).bone;
            float walk=ss(587,698,root[i].y);
            float pelvis=lower[i]*walk,torso=upper[i]*walk;
            V shift{};
            if(weight[i]*walk>0){
                float total=0;
                for(int k=-7;k<=7;k++){
                    float w=bell(k/2.57f);
                    shift+=w*(root[std::clamp(i+k,0,count-1)]-root[i]);total+=w;
                }
                shift*=weight[i]*walk/total;
                shift.y=12.f*tanhf(shift.y*.068f);
            }
            // Seated at the knock, Felix turns far past his shoulder.
            // Let the weight roll onto one hip while both soles stay put.
            if(take.id=="09b"&&who==FELIX){
                pelvis+=.465f*bump(2.423f,3.438f,3.838f,4.811f,take.at(start+i).time);
                V seat=b[THIGH_R].o-root[i];
                shift+=.40f*(seat-rot(seat,Y,pelvis));
            }
            // At the centre of a symmetric turn the heading can already
            // be right, even as averaging in world space has brought
            // the hips too close together. Restore width by speed.
            float turnRate=.5f*fabsf(hips[std::min(count-1,i+1)]-hips[std::max(0,i-1)]);
            float width=walk*ss(2.5f*deg,7.f*deg,turnRate);
            auto turn=[&](Joint j,V pivot,float amount,V travel){
                auto& f=b[j];
                f={pivot+travel+rot(f.o-pivot,Y,amount),
                   rot(f.x,Y,amount),rot(f.y,Y,amount),rot(f.z,Y,amount)};
            };
            // The seated turn already carries the spine with the chest.
            // Split the remaining twist along the back instead of adding
            // the new hip turn a second time at the lumbar joint.
            float twist=remainderf(shoulders[i]+torso-hips[i]-pelvis,tau);
            float spine=atan2f(b[SPINE].z.x,b[SPINE].z.z);
            float halfway=remainderf(hips[i]+pelvis+.54f*twist-spine,tau);
            float lowerBack=mix(mix(pelvis,torso,.54f),halfway,ss(20*deg,47*deg,fabsf(twist)));
            if(pelvis==0&&torso==0&&lowerBack==0&&len(shift)==0&&width==0)continue;
            turn(HIPS,root[i],pelvis,shift);
            for(auto thigh:{THIGH_L,THIGH_R}){
                turn(thigh,root[i],pelvis,shift);
                auto ref=raw[start+i].actor[who].bone;
                V socket=b[HIPS].at(ref[HIPS].local(ref[thigh].o));
                b[thigh].o=mix(b[thigh].o,socket,width);
            }
            turn(SPINE,b[SPINE].o,lowerBack,shift*.49f);
            if(torso==0)continue;
            V pivot=b[CHEST].o;
            for(auto j:{CHEST,NECK,CLAV_L,CLAV_R,UPPER_L,UPPER_R})turn(j,pivot,torso,{});
            // The gaze leads a pivot. Keep the head's world-space
            // direction while its base follows the shoulder girdle.
            b[HEAD].o=pivot+rot(b[HEAD].o-pivot,Y,torso);
            for(auto j:{ELBOW_L,ELBOW_R})turn(j,pivot,.39f*torso,{});
        }
        start=end;
    }
}
} // namespace jf
