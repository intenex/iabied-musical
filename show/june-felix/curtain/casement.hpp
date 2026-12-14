#pragma once
#include "edit.hpp"
#include "../interior.hpp"

namespace jf::curtain {
// A three-light opening. The stile between the two leaves on the
// screen right folds out of the way with them. The transom stays put.
// Both the glass and the frame are built from the same hinges.
struct Casement : Craft {
    using Craft::Craft;
    Paint slate{0x1b2536,GLAZE,.381f},seal{0x171c23,MATTE,.67f},
          bronze{0xb38447,BRASS,.418f},putty{0x474747,MATTE,.599f};
    static constexpr float span[3]={571,572,571};
    static constexpr float high=887;
    static Frame axis(int i,float opening){
        float a=1.477f*opening,b=1.443f*opening;
        V left={-1607,944,-2310-oriel},right={107,944,-2310-oriel};
        if(i==2)return Frame{right}.turn(Y,-b).offset({-span[i],0,0});
        Frame side=Frame{left}.turn(Y,a);
        if(i==0)return side;
        return Frame{side.at({span[0],0,0})}.turn(Y,-a);
    }
    void leaf(int i,float opening){
        float w=span[i];
        Scope at(g,axis(i,opening));
        float r=high/2;
        for(float d:{-1.f,1.f}){
            bool inside=i==1||((i==2)==(d>0));
            float x=d>0?w-18:18;
            box({x,r,0},{32,high,42},3.1f,slate);
            box({x-d*12,r,-20},{12,high,14},3,seal);
            box({x-d*17,r,11},{9,high-61,14},1,putty);
            float y=d<0?17:high-17;
            box({w/2,y,0},{w-67,33,42},3.13f,slate);
            box({w/2,y-13*d,-21},{w-59,8,8},2,seal);
            if(inside)for(float q:{126.f,711.f}){
                V p={x+d*15,q,-23};
                box({x,q+32,-21},{34,91,7},1,slate.tint(1.32f));
                cylinder(p,7.13f,68,bronze,9);
                for(float lift:{2.f,63.f})band(p+Y*lift,7.7f,1.91f,seal,9,4);
            }
        }
        if(i==1||i==2){
            float s=i==1?1.f:-1.f;
            float x=i==1?w-19:19;
            box({x,417,27},{31,142,12},4,bronze);
            g.curve({Q{x,459,31,7},Q{x,474,68,8},
                     Q{x-23*s,457,77,7},Q{x-22*s,369,82,7}},bronze,14,8,X);
            for(float y:{359.f,476.f})stud({x,y,34},4,2,slate,8);
        }
    }
    void lower(float opening){
        size_t first=g.v.size();
        for(int i=0;i<3;i++)leaf(i,opening);
        for(size_t i=first;i<g.v.size();i++)g.v[i].p.w+=32;
    }
};
} // namespace jf::curtain
