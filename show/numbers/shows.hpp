#pragma once
#include "stage.hpp"
#include "rehearsal.hpp"
#include "hopes.hpp"

namespace jf::numbers {
// Every flat of a song on one bench, to check the drawing and the sawing.
template<class Art> struct PaintShop:Show {
    Art art;
    float duration()const override{return 60;}
    int cast()const override{return 1;}
    int shot(float t)override{return int(t);}
    void build(Mesh& g,int,float t)override{
        int first=int(t+.01f)*12;
        for(int i=0;i<12&&first+i<int(art.pieces.size());i++){
            auto& q=art.pieces[first+i];float mm=560.f/std::max(q.w,q.h);
            art.flat(g,first+i,Frame{{(i%4-1.5f)*640,(1-i/4)*620.f-250,0}}.turn(Y,.16f),mm);
        }
        g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*4000,(v-.5f)*3000,-160},Paint(0x57443c),Q{},Z);});
    }
    Lens lens(float)override{Lens l;l.eye={0,60,5200};l.target={0,60,0};l.width=2900;l.focus=5200;l.aperture=0;return l;}
    Light light(float,const Lens&)override{Rig r;r.flood(unit(V{-.5f,.7f,.8f}),{1.7f,1.6f,1.45f},{0,0,0},2400);r.light.skyRGB={.5f,.5f,.55f};return r.light;}
};
// Each mood for a second, June and Felix side by side, close.
struct Faces:Show {
    Score S{"hopes-and-copes"};
    vector<Part> parts;
    Faces(){
        parts.emplace_back(JUNE,S,-1,1.f);parts.emplace_back(FELIX,S,-1,2.f);
        const Mood moods[]={CALM,DELIGHT,BEAM,SLY,ARCH,SCOLD,HOPE,PLEAD,SHOCK,WORRY,SORROW,TENDER,EARNEST,SMUG};
        int k=0;for(auto& p:parts){p.place(-5,{k?230.f:-230.f,k?-62.f:0.f,0},0);for(int i=0;i<14;i++)p.at(i-.6f).face(moods[i]).look({0,1300,4000}).over(.2f);k++;}
    }
    float duration()const override{return 14;}
    int cast()const override{return 3;}
    int shot(float t)override{return int(t);}
    void build(Mesh& g,int k,float t)override{
        if(k==2){g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*6000,v*4000,-900},Paint(0x6a5148),Q{},Z);});return;}
        dressed(g,parts[k],k?HOPEFUL[1]:DEBUNKER,t);
    }
    Lens lens(float)override{Lens l;l.target={0,1330,0};l.eye={0,1340,2600};l.width=aspect>1?1000:700;l.focus=2600;l.aperture=2;return l;}
    Light light(float,const Lens&)override{Rig r;r.flood(unit(V{-.35f,.35f,.87f}),{1.3f,1.16f,.98f},{0,1300,0},900);r.light.skyRGB={.2f,.19f,.21f};return r.light;}
};
inline std::unique_ptr<Show> open(const string& name){
    if(name=="rehearsal")return std::make_unique<Rehearsal>();
    if(name=="hopes-and-copes")return std::make_unique<Hopes>();
    if(name=="faces")return std::make_unique<Faces>();
    if(name=="paint-hopes")return std::make_unique<PaintShop<HopesArt>>();
    throw std::runtime_error("No show called "+name);
}
} // namespace jf::numbers
