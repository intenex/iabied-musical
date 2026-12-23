#pragma once
#include "../apartment.hpp"
#include "crossing.hpp"
#include "departure.hpp"
#include "neckline.hpp"
#include "wadding.hpp"
#include "photography.hpp"
#include "street.hpp"
#include "casement.hpp"
#include "attention.hpp"
#include "drift.hpp"

namespace jf::curtain {
struct Call {
    using Camera=curtain::Camera;
    static void prepare(Take& take){
        Edit cut(take);
        rehearse(take);
        departure(take);
        const Pose ada=fitting(ADA,true),mr=fitting(OKAFOR,true);
        Blocking b(take);
        Camera camera(take,16/9.f);
        for(auto& a:take.frames){
            float t=a.time;
            a.shot=cut.cut(t,take.duration);
            if(t<11.6f)b.goodbye(a);
            b.pair(a,cut,JUNE);
            b.pair(a,cut,FELIX);
            if(t>13.67f&&t<cut.lift+3.31f)neighbourWindow(a,cut,mr);
            if(t>=21.3f&&t<cut.lift+3.31f)outside(a,cut,ada);
            attention(a,camera);
            if(t>=cut.lift+3.31f){
                for(auto& who:a.actor)who.visible=false;
            }
        }
        passageArms(take);
    }
    static void dress(Mesh& g,const Action& a){
        Apartment(g).action(a,false);
        Casement(g).lower(a.window);
        auto& neighbour=a.actor[OKAFOR];
        if(neighbour.visible){
            Scope at(g,coffeeFrame(neighbour));
            Props pot(g);
            pot.mug(Paint(0x417f7b,GLAZE,.26f),82);
            pot.band({0,93,0},40.5,1.64f,pot.linen,48);
            pot.band({0,87,0},40.6,.74f,pot.ochre,48);
            pot.band({0,9,0},38.61f,1.23f,pot.ochre,48);
        }
        if(a.actor[FELIX].visible)neckline(g,a.actor[FELIX].skull(FELIX));
        if(a.actor[ADA].visible&&!figure::on())shoulderPads(g,a.actor[ADA]); // the new cardigan has its own straps
        Drifts::air().draw(g,a.time);
    }
};
} // namespace jf::curtain
