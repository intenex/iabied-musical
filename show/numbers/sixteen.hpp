#pragma once
// No. 10 "Sixteen Hours": the two engineers who come back with coffee to read the printout ("Results, excellent.").
// The room, the printer and the lettering are the film's (src/cinema/songs/sixteen/sections/outro.ts, shot O2).
#include "cutout.hpp"

namespace jf::numbers {
const Outfit ENGINEER{.cut=Outfit::ROLLNECK,.cloth=rgb(0xc7baa0),.second=rgb(0xc7baa0),.trim=rgb(0x9b4a34),.trousers=rgb(0x3a3d46),.specs=Specs::BROWLINE};
const Outfit PROGRAMMER{.cut=Outfit::TWEED,.cloth=rgb(0x8a5a36),.second=rgb(0x2f5a5e),.trim=rgb(0xe8dcc0),.trousers=rgb(0x2c2a33),.hair={4.6f,2.05f,1.15f}};

struct Returned:Cutout {
    Score S{"sixteen-hours"};
    vector<Part> parts;
    const V PAGE{1.80f,1.02f,1.72f};       // the printed lines on the platen, in the room (m)
    Returned():Cutout("sixteen-results",V{1.56f,0,3.05f},pi){
        from=6882/30.f;to=6992/30.f;
        const float results=S.at("results"),excellent=S.at("excellent");
        parts.emplace_back(FELIX,S,-1,1.3f);parts.emplace_back(JUNE,S,-1,4.1f);
        const V page=at(PAGE);
        // He comes past the lens first, she is a step behind. In stage terms the house is the printer: yaw 0 walks away from us.
        Part& he=parts[0];
        he.marks.clear();he.marks.push_back({results-1.2f,at(3.30f,5.90f),.5f});
        he.go(results-1.2f,excellent+.05f,at(2.35f,3.98f),.62f).go(excellent+.05f,excellent+1.02f,at(1.98f,3.04f),-.10f);
        he.at(results-2).arms({DOWN,MUG}).face(EARNEST).look(page).over(.05f);
        he.at(excellent+1.05f).head(.20f,0,.03f).spine(.05f,0,0).over(.9f);
        he.at(excellent+1.55f).right(SIP).over(.8f);
        Part& she=parts[1];
        she.marks.clear();she.marks.push_back({results-1.0f,at(2.30f,6.10f),.3f});
        she.go(results-1.0f,excellent+.45f,at(1.62f,4.14f),.45f).go(excellent+.45f,excellent+1.42f,at(1.22f,3.20f),-.36f);
        she.at(results-2).arms({MUG,DOWN}).face(HOPE).look(page).over(.05f);
        she.at(excellent+1.45f).spine(.10f,0,-.04f).head(.12f,0,-.05f).over(.8f);
        she.at(excellent+1.95f).look(at(V{1.98f,1.60f,3.04f})).face(DELIGHT).over(.5f);
    }
    static const Arm MUG,SIP;
    int cast()const override{return 2;}
    void build(Mesh& g,int k,float t)override{
        const V glaze=k?rgb(0xe8622c):rgb(0xf2ead8);
        dressed(g,parts[k],k?PROGRAMMER:ENGINEER,t,{},[&](Mesh& m,const Pose& p){mug(m,p,k?0:1,glaze);});
    }
    // Dark room, lit page. The hall's cool light comes through the glass beyond them, the page lights them from in front,
    // and a little of the ceiling light catches hair and shoulders.
    Light light(float,const Lens&)override{
        Rig r;
        const V two=at(V{1.56f,1.1f,3.05f});
        r.flood(unit(at(V{3.9f,2.5f,-1.1f})-two),V{.62f,.80f,1.45f}*1.5f,two,2600);
        r.light.skyRGB=V{.030f,.038f,.052f};
        r.light.rim=unit(at(V{-.6f,2.6f,.4f})-two);r.light.rimRGB=V{.50f,.62f,.95f}*.7f;
        r.spot(at(V{1.80f,1.05f,1.95f}),at(V{1.62f,1.25f,3.05f}),52,30,V{1.5f,1.22f,.92f}*1.3f,900,0,.35f,.6f); // the page
        r.spot(at(V{.35f,3.1f,2.5f}),two,30,24,V{1.25f,1.12f,.95f}*.42f,3000,0,.2f,1);                          // the troffer
        return r.light;
    }
};
// Coffee carried at the belt; coffee on its way up.
const Arm Returned::MUG{{.06f,-.60f,.52f},{-.16f,.10f,.98f},{.96f,.16f,.10f},{.62f,-.66f,-.40f},GRIP};
const Arm Returned::SIP{{-.02f,-.22f,.52f},{-.34f,.28f,.90f},{.92f,.10f,.30f},{.74f,-.66f,-.10f},GRIP};
} // namespace jf::numbers
