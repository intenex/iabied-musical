#pragma once
#include "articulation.hpp"
#include <memory>

namespace jf::identity {
#include "identity.inc"
struct Parting {int16_t i,x,y,z,w;};
#include "drape.inc"

// The same two fitted neutral shapes drive the short films, the speech
// checks and the interchangeable characters. No camera-specific offsets
// enter a film. Both sides of a closed mouth retain the same seam.
struct Model {
    HairStyle cut;
    Articulation actor;
    template<size_t N,size_t M,size_t P>
    Model(bool male,const int16_t (&face)[N],const int16_t (&field)[M],const Parting (&guide)[P]){
        static_assert(N==Articulation::count+Articulation::extra+8+72+12+3*FacialCage::count);
        static_assert(M==3*HairField::count);
        const int16_t* src=face;
        auto load=[&](auto& data){
            for(float& v:data)v=*src++*(1.f/4096);
        };
        load(actor.value);
        actor.prepare(male);
        load(actor.rim);load(actor.bite.value);load(actor.naris.wall);
        actor.surfaces=true;
        load(actor.orbit.lens);load(actor.orbit.arc);load(actor.orbit.shelf);
        actor.orbit.active=true;
        float edge[FacialCage::count*3];load(edge);
        actor.perimeter.set(FacialCage::perimeter(male),edge);
        cut.roots.resize(HairField::count);
        for(size_t i=0;i<HairField::count;i++){
            const auto* p=field+3*i;
            cut.roots[i]=Q{float(p[0]),float(p[1]),float(p[2]),0}*(1.f/64);
        }
        cut.curves.resize(HairStyle::knots*301);
        for(auto v:guide)
            cut.curves[v.i]=Q{v.x/64.f,v.y/64.f,v.z/64.f,v.w/2048.f};
        actor.style=&cut;
    }
    Model(const Model&)=delete;
    Model& operator=(const Model&)=delete;
};
inline const Articulation* principal(bool male){
    static const Model june(false,juneFace,juneComb,juneRibbon);
    static const Model felix(true,felixFace,felixComb,felixRibbon);
    return male?&felix.actor:&june.actor;
}

// Small volume changes at the lip roll, upper lid and medial arch. The
// coefficients depend only on the performance, never the camera. Clamps
// keep secondary shapes within the measured range even in extremes.
inline std::shared_ptr<const Articulation> perform(bool man,std::array<float,5> drive,
                                                   std::array<float,6> lip){
    auto rig=std::make_shared<Articulation>(*principal(man));
    const auto& action=man?felixMotion:juneMotion;
    for(int j=0;j<5;j++){
        const auto* a=action[j];
        for(int i=0;i<Articulation::muscles;i++)
            rig->value[i]+=drive[j]*(a[i]*(1.f/4096));
    }
    // The lip reveals different portions of the enamel as it rounds,
    // stretches, or pulls into a smile. Drive both arches in the same
    // coordinate system as the lip pads. The final two terms describe
    // combinations of an open jaw with a rounded or smiling mouth.
    const auto& curves=man?felixSpeech:juneSpeech;
    float open=sat(2*drive[1]);
    float amp[]={drive[0],drive[1],drive[2],lip[0],lip[1],lip[2],lip[3],
                 lip[4],lip[5],open*drive[2],open*drive[0]};
    static_assert(std::size(amp)==std::size(juneSpeech));
    for(size_t i=0;i<std::size(amp);i++){
        if(amp[i]==0)continue;
        const auto* k=curves[i];
        float t=amp[i]*(1.f/4096);
        for(int j=0;j<20;j++)rig->value[j]+=t*k[j];
        for(int j=0;j<14;j++)rig->bite.value[j]+=t*k[20+j];
        if(i<3)for(int j=0;j<12;j++)rig->naris.wall[j]+=t*k[34+j%6];
    }
    return rig;
}
} // namespace jf::identity
