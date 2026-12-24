#pragma once
// A bare stage for checking poses, faces, steps and costumes. No song uses it.
#include "stage.hpp"
#include "company.hpp"

namespace jf::numbers {
struct Rehearsal:Show {
    Score S{"hopes-and-copes"};
    vector<Part> parts;
    Rehearsal(){
        parts.emplace_back(JUNE,S,S.voice("lead"),1.f);
        parts.emplace_back(FELIX,S,S.voice("choir"),2.f);
        Part &june=parts[0],&felix=parts[1];
        june.place(0,{460,0,0},-.12f);felix.place(0,{-460,0,0},.12f);
        june.feel(0,1);felix.feel(0,1);
        // Each pose for two seconds, in the order of the library.
        const Arms list[]={DOWN,WELCOME,OFFER,ALOFT,VEE,HIP,AHEAD,WAG,HEART,STOPIT,SHRUG,CLASP,TIP};
        const Mood moods[]={CALM,DELIGHT,BEAM,SLY,ARCH,SCOLD,HOPE,PLEAD,SHOCK,WORRY,SORROW,TENDER,SMUG};
        for(int i=0;i<13;i++)for(auto* p:{&june,&felix}){
            auto& c=p->at(2.f*i).over(.55f).face(moods[i]);
            if(i==6||i==7||i==10||i==12)c.right(list[i].r).left(i==12?DOWN:HIP);else c.arms(list[i]);
        }
        // Then a walk across, a turn and back.
        june.go(27,30,{-460,0,0},0);june.go(30.5f,33.5f,{460,0,300},-.12f);
        felix.go(27,30,{460,0,-300},0);felix.go(30.5f,33.5f,{-460,0,0},.12f);
        june.at(27).arms(DOWN).face(DELIGHT);felix.at(27).arms(DOWN).face(DELIGHT);
        // Kicks.
        for(int i=0;i<4;i++)for(auto* p:{&june,&felix}){
            p->at(35+i*.84f).kick(i&1,{0,-330,560}).over(.3f,0);p->at(35.42f+i*.84f).stand().over(.3f,0);
        }
    }
    float duration()const override{return 40;}
    int cast()const override{return 3;}
    int shot(float)override{return 0;}
    void build(Mesh& g,int k,float t)override{
        if(k==2){
            g.patch(60,60,[&](float u,float v){V p{(u-.5f)*9000,0,(.5f-v)*7000};return Vertex(p,Paint(0x6a3d22,WOOD,.42f),Q{p.x,p.z,0,0},Y);});
            g.patch(420,30,[&](float u,float v){float x=(u-.5f)*9000;return Vertex(V{x,v*4600,-1500+75*sinf(x*.0173f)+24*sinf(x*.041f)},Paint(0x6d101c,VELVET,.8f),Q{x,v*4600,1,0});});
            return;
        }
        const char* plain=getenv("PLAIN");
        dressed(g,parts[k],plain?EVERYDAY:k?HOPEFUL[0]:DEBUNKER,t);
    }
    Lens lens(float)override{
        Lens l;l.target={0,870,0};l.eye={0,1150,5600};l.width=aspect>1?3300:2100;
        if(auto* q=getenv("NEAR")){
            // NEAR=x of the performer; HIGH=height looked at; WIDE=millimetres across; YAW=degrees round them
            auto num=[](const char* n,float d){auto* v=getenv(n);return v?float(atof(v)):d;};
            float x=float(atof(q)),y=num("HIGH",960),wide=num("WIDE",aspect>1?2100:1000),yaw=num("YAW",0)*deg;
            l.target={x,y,0};l.eye=l.target+V{4300*sinf(yaw),60+.04f*wide,4300*cosf(yaw)};l.width=wide;l.focus=4300;
        }
        l.focus=5600;l.aperture=9;return l;
    }
    Light light(float t,const Lens&)override{
        Rig r;
        r.follow({-900,4300,5200},{0,800,0},1250,{1.55f,1.30f,1.02f},.35f,.12f,2600);
        r.spot({2600,3900,-900},{300,900,0},16,9,{2.4f,1.35f,.7f},4200,.8f,.2f);
        r.spot({-2600,3900,-900},{-300,900,0},16,9,{.6f,1.0f,2.3f},4200,.8f,.2f);
        r.spot({0,-60,2100},{0,900,-300},50,30,{.55f,.30f,.15f},1500,0,.5f,.4f);
        r.air(.0000050f,t);
        return r.light;
    }
};
} // namespace jf::numbers
