#pragma once
#include "traffic.hpp"
#include "ferry.hpp"
#include "flight.hpp"
#include "exchange.hpp"
#include "barge.hpp"

namespace jf::curtain {
// Draw a local indexed mesh only once. One rigid frame per vehicle
// drives the shadow, the reflection and every instant of the shutter.
struct Passage {
    static constexpr int ferry=Traffic::count,swifts=ferry+1,
                         clock=swifts+Flight::birds,barge=clock+Exchange::hands,count=barge+1;
    using Fleet=std::array<Frame,count>;
    static_assert(sizeof(Frame)==64&&sizeof(Fleet)<=4096);
    static Frame frame(int i,float seconds){
        if(i==barge)return Barge::frame(seconds);
        if(i>=clock)return Exchange::axle(i-clock,seconds);
        if(i>=swifts)return Flight::frame(i-swifts,seconds);
        if(i==ferry)return Ferry::frame(seconds);
        return Traffic::frame(i,seconds);
    }
    static Fleet poses(float seconds){
        Fleet p;
        for(int i=0;i<count;++i)p[i]=frame(i,seconds);
        return p;
    }
    // Contact shadows and light loss through the covered approaches.
    // Keep a common slot number across the geometry and both passes.
    static auto deck(float t){
        std::array<Q,Traffic::count+1> q{};
        q[0]={Traffic::count,Suspension::abutment,0,0};
        for(int i=0;i<Traffic::count;++i){
            auto k=Traffic::trip(i).type;
            q[i+1]={Traffic::along(i,t),i<Traffic::vehicles?Traffic::halfLane:-Traffic::halfLane,
                    k==Traffic::BUS?5.196f:k==Traffic::VAN?2.639f:2.159f,Traffic::track(k)*.5f+.161f};
        }
        return q;
    }
    static void vehicle(Mesh& g,int i){
        if(i>=swifts&&i<clock){Flight::append(g,i-swifts);return;}
        Scope survey(g,Frame{{},1000*X,1000*Y,1000*Z});
        if(i==barge){Barge(g).build();return;}
        if(i>=clock){Exchange(g).hand((i-clock)%2);return;}
        if(i==ferry){Ferry(g).build();return;}
        Traffic(g).car(Traffic::trip(i));
    }
    static void append(Mesh& g){
        for(int i=0;i<count;++i){
            size_t start=g.v.size();
            vehicle(g,i);
            for(size_t j=start;j<g.v.size();j++){
                Vertex& v=g.v[j];
                v.p.w+=256*(1+i);
                if(v.c.w>0)v.c.w=(i==ferry||i==barge)?-30.f:float(i+2);
            }
        }
    }
};
} // namespace jf::curtain
