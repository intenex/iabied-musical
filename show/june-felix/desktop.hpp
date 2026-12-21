#pragma once
#include "gesture.hpp"
#include "hands.hpp"

namespace jf {
// Resolve the *path* of a palm against the open book of the laptop, in
// its two independent frames. This keeps a pointing finger out of the
// display without freezing the gesture or bending just its last joint.
inline void desk(Take& take,bool seat=false){
    const int count=int(take.frames.size());
    Mesh skin;
    for(int side:{0,1,2}){
        bool cell=side==2;
        if(seat&&cell)continue;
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
            bool near=false;
            auto test=[&](V x,float r){
                V v=deck.local(x);
                float dx=fabsf(v.x)-(cell?37:160),dz=fabsf(v.z)-(cell?77.5f:115);
                float gap=std::max(dx,dz);
                float top=cell?0:open?13.2f+2.3f*ss(48,32,v.z):25.7f;
                if(seat&&open){
                    // Pass over the keys at rest. Only the deliberate
                    // index stroke lands on a moving key, after easing.
                    float keys=ss(39,31,v.z)*ss(-94,-86,v.z)*ss(151,144,fabsf(v.x));
                    top=12.81f+3.66f*keys;
                }
                float up=x.y-deck.o.y;
                near|=gap<r+25&&up>-r-22&&up<r+top+20;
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
            if(seat&&near){
                // After a turn of her chair the outside of June's hand
                // can touch the lid while every joint remains clear.
                // Use the same mesh as the film for this last distance.
                skin.reset();
                Hand grip(skin,p,Head(JUNE,p.e),len(p.bone[UPPER_L].o-p.bone[UPPER_R].o)/334.f,side);
                grip.sweep();grip.web();
                for(int j=0;j<5;j++)grip.finger(j);
                grip.knuckles();
                for(const auto& point:skin.v){
                    V q=deck.local(point.p.xyz);
                    float edge=fmaxf(fabsf(q.x)-160,fabsf(q.z)-115);
                    if(q.y<-.5f||q.y>27||edge>=7)continue;
                    float keys=ss(39,31,q.z)*ss(-94,-86,q.z)*ss(151,144,fabsf(q.x));
                    float pad=ss(60,55,fabsf(q.x))*ss(33,44,q.z)*ss(110,103,q.z);
                    float top=open?12.51f+3.47f*keys+.69f*pad:25.76f;
                    depth[i].x=fmaxf(depth[i].x,(top-q.y)*ss(7,0,edge));
                }
            }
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
            if(seat)delta.y=fmaxf(delta.y,depth[i].x);
            auto& p=take.frames[i].actor[role];
            if(p.visible&&len(delta)>.001f)Gesture(p,cell?1:side).shift(delta,.45f);
        }
    }
}
} // namespace jf
