#pragma once
// A bench for No. 02's sets, pieces and headdresses: one thing a second. gods.hpp is the show itself.
#include "gods.hpp"

namespace jf::numbers {
struct GodsBench:Show,GodsSets {
    vector<Part> gods;vector<const Outfit*> wear{&TIGERGOD,&SCORPIONGOD,&WHALEGOD,&REDWOODGOD,&BACTERIAGOD,&POXGOD,&APEGOD};
    GodsBench(){
        white=art.blank_();survey();const Role who[7]={JUNE,OKAFOR,OKAFOR,JUNE,ADA,ADA,FELIX};
        for(int k=0;k<7;k++){gods.emplace_back(who[k],S,-1,1.f+k);auto& p=gods.back();V s=seat(k);p.place(-5,s+V{0,who[k]==ADA?330.f:0.f,0},facing_(k));p.at(-1).arms(DOWN).face(k%2?SLY:DELIGHT).look({0,1300,6000}).over(.1f);}
    }
    float duration()const override{return 60;}
    int cast()const override{return 9;}
    int shot(float t)override{return int(t);}
    void build(Mesh& g,int k,float t)override{
        const int s=int(t);
        if(k<7){if(s==0||s==3+k)dressed(g,gods[k],*wear[k],t,{},[&](Mesh& m,const Pose& p){crown(m,k,p,gods[k].role,t);collar(m,k,p,gods[k].role);if(k==0)talons(m,p);});return;}
        if(k==8){if(s<2||(s>=3&&s<10)){table(g,t,3.2f*(s==1),0,.5f);}return;}
        if(s==0||(s>=3&&s<10)){cosmos(g,t,1,0,2);floor_(g,0);moon(g,MOON,MOONR,.30f);for(int i=0;i<7;i++)throne(g,i,1,0);pouffe(g,4);pouffe(g,5);plates(g);return;}
        if(s==1)return;
        Craft c(g);
        if(s!=1)g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*9000,v*6000-20,-1600},Paint(0x6a5148),Q{},Z);}),g.patch(2,2,[&](float u,float v){return Vertex(V{(u-.5f)*9000,0,2600-v*4200},Paint(0x4a3a38),Q{},Y);});
        if(s==2){auto at=[&](int i){return Frame{{(i-3)*230.f,0,0}};};tigerPiece(g,at(0),t);scorpionPiece(g,at(1),t);whalePiece(g,at(2),t);redwoodPiece(g,at(3),t);bacteriaPiece(g,at(4),t);poxPiece(g,at(5),t);mind(g,at(6),t,170,1);}
        if(s==10){for(int i=0;i<5;i++){Folk f;f.up=i==0?0:i==1?.5f:1;f.suit=i==3;f.glow=i==4;if(i>=1)f.right={-60,60,20};Scope o(g,Frame{{(i-2)*230.f,0,0}});base(g,Paint(0xc9343f,GLAZE,.2f));folk(g,f);}}
        if(s==11){auto p=scales(g,Frame{{-500,0,0}},.12f);brain(g,Frame{p.l},190,rgb(0xb8848c),0,t);brain(g,Frame{p.r},105,rgb(0xe8a49a),1,t);beaver(g,Frame{{420,0,0}}.turn(Y,-.5f),t,2,1);}
        if(s==12){pickup(g,Frame{{-500,0,0}}.turn(Y,.4f));rocket(g,Frame{{120,160,0}},1,t);trafficLight(g,{620,-900,0},1);}
        if(s==13){convertible(g,Frame{{0,0,0}}.turn(Y,-.7f),.3f,t);}
        if(s==14){chair(g,Frame{{-300,0,0}}.turn(Y,.2f),1);mind(g,Frame{{500,0,0}}.turn(Y,.4f),t,420,1,1);}
    }
    Lens lens(float t)override{
        const int s=int(t);Lens l;l.aperture=0;auto see=[&](V at,float w,float yaw,float pitch){float d=1.75f*w;l.target=at;l.eye=at+V{d*sinf(yaw)*cosf(pitch),d*sinf(pitch),d*cosf(yaw)*cosf(pitch)};l.width=w;l.focus=d;};
        if(s==0)see(V{0,1350,-900},5600,0,.10f);else if(s==1)see(TC+V{0,H,0},3300,0,1.15f);else if(s==2)see(V{0,150,0},1700,0,.12f);
        else if(s<10){int k=s-3;V p=seat(k);see(p+V{0,(gods[k].role==ADA?1330.f:1560.f)+(k==3?250.f:0.f),0},k==3?1900:1300,facing_(k)*.6f,.02f);}
        else if(s==10)see(V{0,150,0},1300,0,.12f);else if(s==11)see(V{0,420,0},2300,0,.14f);else if(s==12)see(V{0,330,0},1900,0,.12f);else if(s==13)see(V{0,420,0},3000,0,.14f);else see(V{0,800,0},2900,0,.08f);
        return l;}
    Light light(float t,const Lens&)override{Rig r;const int s=int(t);
        if(s==0||(s>=3&&s<10)){r.follow({-1900,4600,6600},{0,1000,-900},3600,{1.15f,1.0f,.84f},0,.05f,4200);r.spot({3400,3700,-1200},{100,1000,-1200},34,16,{1.1f,.45f,.75f},4200,.25f,.2f);r.spot({-3400,3700,-1200},{-100,1000,-1200},34,16,{1.2f,.7f,.3f},4200,.25f,.2f);r.light.skyRGB={.16f,.13f,.17f};return r.light;}
        r.flood(unit(V{-.45f,.8f,.55f}),{1.5f,1.36f,1.18f},{0,400,0},2600);r.light.skyRGB={.24f,.23f,.25f};return r.light;}
};
} // namespace jf::numbers
