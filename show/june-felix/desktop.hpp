#pragma once
#include "gesture.hpp"

namespace jf {
// Resolve the *path* of a palm against the open book of the laptop, in
// its two independent frames. This keeps a pointing finger out of the
// display without freezing the gesture or bending just its last joint.
inline void desk(Take& take){
    const int count=int(take.frames.size());
    for(int side:{0,1,2}){
        bool cell=side==2;
        if(cell&&(take.id=="02"||take.id=="11"||take.id=="12"))continue;
        int role=cell?FELIX:JUNE;
        std::vector<P> depth(count);
        std::vector<V> normal(count);
        for(int i=0;i<count;i++){
            auto& a=take.frames[i];
            auto& item=a.prop[cell?PHONE:LAPTOP];
            auto& p=a.actor[role];
            if(!item.visible||!p.visible)continue;
            Gesture hand(p,cell?1:side);
            Frame deck=item.model;
            if(len(hand.wrist.o-deck.o)>(cell?269:538))continue;
            Frame glass=deck.offset({0,21,-108}).turn(X,-.35f).offset({0,107,0});
            bool open=!cell&&a.screen>0;
            normal[i]=glass.z;
            auto test=[&](V x,float r){
                V v=deck.local(x);
                float dx=fabsf(v.x)-(cell?37:160),dz=fabsf(v.z)-(cell?77.5f:115);
                float gap=std::max(dx,dz);
                float top=cell?0:open?13.2f+2.3f*ss(48,32,v.z):25.7f;
                float up=x.y-deck.o.y;
                depth[i].x=fmaxf(depth[i].x,(top+r-.37f-up)*ss(21+r,r,gap)*ss(-52,-13,up));
                if(open){
                    V l=glass.local(x);
                    float edge=fmaxf(fabsf(l.x)-160,fabsf(l.y)-109);
                    depth[i].y=fmaxf(depth[i].y,(7.1f+r-l.z)*ss(26+r,1+r,edge)*ss(-115,-54,l.z));
                }
            };
            for(auto& d:hand.finger)for(int j=0;j<4;j++){
                auto q=d[j];
                test(q.xyz,q.w);
                if(j){auto v=(q+d[j-1])*.5f;test(v.xyz,v.w);}
            }
            V mid=(hand.finger[1][0].xyz+hand.finger[2][0].xyz)*.5f;
            for(int j=0;j<=5;j++)test(mix(hand.wrist.o,mid,j*.2f),j?14.6f:18);
        }
        // Anticipate an impact, leave with a little ease. A short
        // symmetric envelope avoids introducing any lag at first contact.
        std::vector<V> shift(count);
        for(int i=0;i<count;i++){
            P need=depth[i];
            for(int k=-5;k<=5;k++)if(i+k>=0&&i+k<count)
                need=simd_max(need,depth[i+k]*ss(6,0,std::abs(k)));
            shift[i]=Y*need.x+normal[i]*need.y;
        }
        for(int i=0;i<count;i++){
            V delta=.56f*shift[i]+.22f*(shift[std::max(0,i-1)]+shift[std::min(count-1,i+1)]);
            auto& p=take.frames[i].actor[role];
            if(p.visible&&len(delta)>.001f)Gesture(p,cell?1:side).shift(delta,.45f);
        }
    }
}
} // namespace jf
