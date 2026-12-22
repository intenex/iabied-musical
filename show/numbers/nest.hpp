#pragma once
#include "nest-sets.hpp"
#include "staged.hpp"
namespace jf::numbers {
struct Crew:Show { // the three captains on a bench
    NestArt art;Score S{"correct-nest"};vector<Part> parts;const Fur* looks[3]={&MINT,&PEACH,&IRIS};
    Crew(){white=art.blank_();for(int k=0;k<3;k++){parts.emplace_back(ADA,S,-1,1.f+k);auto& p=parts.back();fledge(p,looks[k]->under);p.place(-5,{(k-1)*700.f,0,0},k==0?.3f:k==1?0.f:-.3f);
        p.at(-1).arms(DOWN).face(CALM).look({0,900,4000}).over(.1f);p.at(.6f).arms(WELCOME).face(DELIGHT).over(.4f);p.at(1.6f).left(ALOFT).right(HIP).face(BEAM).over(.4f);p.at(2.6f).arms(SHRUG).face(ARCH).over(.4f);p.at(3.6f).left(HEART).right(DOWN).face(TENDER).over(.4f);}}
    float duration()const override{return 14;}int cast()const override{return 4;}int shot(float t)override{return int(t);}
    void build(Mesh& g,int k,float t)override{if(k==3){g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*9000,v*4000-10,-1100},Paint(0x3a4560),Q{},Z);});g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*9000,0,1100-v*2200},Paint(0x3f5a48),Q{},Y);});return;}furry(g,parts[k],*looks[k],fmodf(t,5));}
    Lens lens(float t)override{Lens l;l.target={0,520,0};l.eye={0,700,4300};l.width=2500;l.focus=4300;l.aperture=2;if(t>=5){int k=int(t-5)%3;V p{(k-1)*700.f,700,0};l.target=p;l.eye=p+(t>8?V{1500,60,500}:V{0,30,1900});l.width=760;l.focus=1900;}return l;}
    Light light(float,const Lens&)override{Rig r;r.flood(unit(V{-.45f,.6f,.75f}),{1.5f,1.42f,1.3f},{0,600,0},1800);r.light.skyRGB={.26f,.29f,.38f};r.light.rimRGB={.6f,.8f,1.2f};return r.light;}
};
} // namespace jf::numbers
