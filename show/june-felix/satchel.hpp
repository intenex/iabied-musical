#pragma once
#include "craft.hpp"

namespace jf {
// One bag in two locations. It's on the middle peg at night and worn
// over Ada's school clothes in the last scene. -Z faces out of the bag.
struct Satchel : Craft {
    using Craft::Craft;
    Paint canvas{0x307d86,CLOTH,.78f},piping{0x214d58,CLOTH,.76f};
    Paint lining{0x55a9a1,CLOTH,.82f},pull{0xe46d53,JERSEY,.76f};
    Paint pocket{0xcd7547,CLOTH,.74f};
    // The front half of each strap follows the chest. Share the curve
    // with the hand animation so the fingers find the actual sewn edge.
    static std::array<Q,10> path(V bag,float s){
        return {four(bag+V{s*91,-107,48},14),Q{s*118,-144,-12,12},
            Q{s*97,-117,56,12},Q{s*78,-74,74,16},Q{s*68,-28,84,17},Q{s*65,34,85,17},
            Q{s*69,81,62,17},Q{s*72,108,13,17},Q{s*76,99,-42,17},four(bag+V{79*s,119,51},18)};
    }
    static Q front(float height){
        // Solve the monotone section between buckle and shoulder.
        auto strap=path({},1);
        float low=3/9.f,high=6/9.f;
        for(int i=0;i<12;i++){
            float t=.5f*(low+high);
            if(spline(strap,t).y<height)low=t;
            else high=t;
        }
        return spline(strap,.5f*(low+high));
    }
    void pack(){
        box({0,0,0},{262,329,143},57,canvas,5);
        box({0,-123,1},{248,94,134},41,piping,4);
        box({0,-65,-63},{228,144,71},31,pocket,4);
        box({0,-25,-99},{178,5,4},2,piping,2);
        box({62,-38,-102},{9,28,4},2,pull,2);
        g.curve({Q{-39,148,0,7},Q{-29,191,1,7},Q{22,194,0,7},Q{38,144,0,7}},piping,30,10,Y,.57f);
        for(float side:{-1.f,1.f}){
            g.curve({Q{side*127,-95,0,2},Q{side*131,52,0,3},Q{side*113,141,0,3},
                    Q{side*66,164,0,3},Q{0,165,0,3}},piping,35,9);
            box({side*123,-82,3},{38,122,96},17,lining,3);
            band({side*120,-33,3},24,2.3f,canvas,32,7);
        }
        cylinder({119,-26,2},19.5f,106,coral,32);
        cylinder({119,31,2},17,13,white,26);
        cylinder({119,41,2},7,6,ink,18);
        // Two lines of topstitching, a luggage label and a brass zipper.
        for(float y:{-18.f,-34.f})for(int i=-10;i<=10;i++)
            box({8.2f*i,y,-98.65f},{4.41f,1.2f,.72f},0,linen);
        box({0,71,-71.8f},{68,31,5},2,piping,2);
        box({0,71,-74.5f},{58,22,2},.77f,linen,2);
        box({-8,71,-75.67f},{29,3,.41f},0,canvas);
        box({59,-26,-103},{14,7,6},1.88f,brass);
    }
    void hanging(){
        // The short upper strap reaches around the peg behind the coat.
        Scope hook(g,Frame{{1138,1494,325}}.turn(Z,-.087f).turn(Y,pi+.057f));
        pack();
        for(float s:{-1.f,1.f}){
            g.curve({Q{92*s,128,32,11},Q{121*s,68,83,15},Q{135*s,-105,81,13},
                     Q{88*s,-132,27,11}},piping,23,9,X,.37f);
            g.curve({Q{s*41,141,19,7},Q{s*38,199,87,7},Q{s*32,249,168,7},
                     Q{-20+21*s,269,183,7},Q{-20,269,188,7}},piping,19,8,Y,.63f);
        }
    }
};
} // namespace jf
