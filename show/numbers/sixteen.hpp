#pragma once
// No. 10 "Sixteen Hours": the three who go home and leave the lights on (Leaving), and the two of them who come back with
// coffee to read the printout, "Results, excellent." (Returned). The room, the printer and the lettering are the film's
// (src/cinema/songs/sixteen/sections: v1.ts, shot S1; outro.ts, shot O2).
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

// ---------------------------------------------------------------- "They left the lab lights on tonight" (v1.ts, shot S1)
// The last three go home. The oldest leads and puts a hand to the door. One of the two we meet again in the morning is still
// looking at the panel; she comes past, he turns and goes along with her. Nobody touches the light switch.
// Everybody has a card of their own, at their own distance: the desk covers their legs, the wall covers whoever is through the
// door. A fourth set of pictures is their shadow, seen from the lamp, for the lamp to throw on the floor.
struct Leaving:Cutout {
    static constexpr float PACE=1.16f;               // m/s
    static constexpr float OPENS=.64f,HINGE=-5.4f;   // the door's swing: s before he is through; its hinge (m). The film's door does the same (v1.ts, S1_DOOR)
    enum {OLD,SHE,HE};
    static constexpr int EVERYBODY=-1;
    const int who;
    Score S{"sixteen-hours"};
    const float LAB=S.at("lab",49),LIGHTS=S.at("lights",49),ON=S.at("on",50),TURNS=LAB-1.78f;
    vector<Part> parts;
    const V READOUT{-1.15f,1.95f,6.87f};             // the panel's INTERPRETED figure
    static const Outfit& wears(int k){static const Outfit night{.cut=Outfit::PARKA,.cloth=rgb(0x35506e),.second=rgb(0x46505c),.trim=rgb(0xc9b089),.trousers=rgb(0x3a3d46),.hair={.22f,.17f,.15f},.feather=rgb(0x59646f),.lid=Lid::BEANIE};
        return k==OLD?night:k==SHE?PROGRAMMER:ENGINEER;}
    // A way through the room, its corners walked round, and where along it somebody is who reaches the door's wall at `out`.
    struct Way {
        vector<P> p;float out;
        P along(float d)const{
            if(d<0)return p[0]+unit2(p[1]-p[0])*d;
            for(size_t i=1;i<p.size();i++){float l=simd_length(p[i]-p[i-1]);if(d<=l||i+1==p.size())return p[i-1]+unit2(p[i]-p[i-1])*d;d-=l;}
            return p.back();
        }
        static P unit2(P a){return a/std::max(1e-5f,simd_length(a));}
        float sill()const{float d=0;for(size_t i=1;i<p.size();i++){P a=p[i-1],b=p[i];float l=simd_length(b-a);if(b.y>=7&&a.y<7)return d+l*(7-a.y)/(b.y-a.y);d+=l;}return d;}
        P at(float t)const{const float d=sill()+(t-out)*PACE;P sum{0,0};float w=0;for(int i=-8;i<=8;i++){float u=i/8.f,k=1-u*u;sum+=along(d+u*.75f)*k;w+=k;}return sum/w;}
        float yaw(float t)const{P d=at(t+.12f)-at(t-.12f);return atan2f(d.x,d.y);}
    };
    const Way first{{P{-2.3f,1.5f},P{-3.6f,3.6f},P{-4.93f,6.1f},P{-4.93f,9.5f}},LAB};
    const Way second{{P{2.1f,2.7f},P{.2f,3.8f},P{-2.7f,5.05f},P{-4.93f,6.35f},P{-4.93f,9.5f}},ON-.12f};
    V stand(P p)const{return at(p.x,p.y);}
    float door(float t)const{return smooth(sat((t-LAB+OPENS)/OPENS));}
    explicit Leaving(int k):Cutout("sixteen-leaving",V{-3,0,5},0),who(k){
        from=1373/30.f;to=LIGHTS-.04f;
        parts.emplace_back(OKAFOR,S,-1,2.2f);parts.emplace_back(JUNE,S,-1,4.1f);parts.emplace_back(FELIX,S,-1,1.3f);
        Part &old=parts[OLD],&she=parts[SHE],&he=parts[HE];
        for(int k:{OLD,SHE}){
            const Way* w=k==OLD?&first:&second;Part& p=parts[k];
            p.marks.clear();p.marks.push_back({0,{},0});
            p.rides.push_back({0,1e5f,[=,this](float t){return stand(w->at(t));},0,[=](float t){return w->yaw(t);}});
        }
        old.cadence={.468f,.12f};she.cadence={.440f,.30f};he.cadence={.455f,.21f};
        const V readout=at(READOUT);
        // He pushes the door with the hand on its free side and lets it go once he is in it.
        old.at(40).face(CALM).look(at(V{-4.95f,1.35f,9})).over(.05f);
        old.at(LAB-1.35f).spine(.05f).over(.5f);old.at(LAB-.10f).spine(.02f).over(.5f);
        old.holds.push_back({0,LAB-OPENS-.05f,LAB+.10f,[=,this](float t){
            const float a=1.6f*door(t);const V u{cosf(a),0,sinf(a)},n{sinf(a),0,-cosf(a)};   // along the leaf, out of it towards the room
            Frame f;f.y=dir(n);f.z=unit(Y*.94f+dir(u)*-.34f);f.x=unit(cross(f.y,f.z));f.z=cross(f.x,f.y);
            f.o=at(V{HINGE,1.20f,7.0f}+u*.74f)+f.y*26-f.z*88;return f;},FLAT,.34f});
        old.at(LAB+.16f).head(0,.55f,.03f).spine(0,0,.18f).over(.5f);                           // is everybody coming?
        // She comes past him with a look and a nod towards the door.
        she.at(40).face(CALM).look(at(V{-3.4f,1.45f,6.4f})).over(.05f);
        she.at(TURNS-1.05f).look(at(V{-1.95f,1.55f,5.95f})).face(DELIGHT).over(.45f);
        she.at(TURNS+.10f).head(.10f,0,.05f).over(.22f);she.at(TURNS+.40f).head(0).over(.35f);
        she.at(TURNS+.62f).look(at(V{-4.95f,1.35f,8})).over(.5f);
        // He stands before the panel, hands on his hips, reads the figure, turns and goes along.
        const P place{-1.95f,5.98f};const V here=stand(place);
        const float facing=atan2f(READOUT.x-place.x,READOUT.z-place.y)+.10f;
        he.marks.clear();he.marks.push_back({0,here,facing});
        he.go(TURNS,TURNS+2.95f,stand(P{-4.62f,5.70f}),-1.15f);
        he.at(40).arms({HIP,DOWN}).face(HOPE).look(readout).head(-.06f,0,.05f).spine(-.03f).over(.05f);
        he.at(TURNS-.42f).look(at(V{-1.4f,1.45f,4.9f})).face(DELIGHT).head(0).over(.34f);
        he.at(TURNS-.10f).arms({DOWN,DOWN}).spine(0).over(.45f);
        he.at(TURNS+.55f).look(at(V{-4.95f,1.35f,8})).over(.5f);
    }
    int cast()const override{return 3;}
    void build(Mesh& g,int k,float t)override{if(who==EVERYBODY||who==k)dressed(g,parts[k],wears(k),t,{},[](Mesh&,const Pose&){});}
    // The troffer over the middle of the room, the panel's green on whoever is near it, next to nothing from the hall.
    Light light(float,const Lens&)override{
        Rig r;const V mid=at(V{-2.4f,1.1f,5.2f});
        r.flood(unit(at(V{0,3.1f,3.4f})-mid),V{.96f,1.02f,1.08f}*.62f,mid,3400);
        r.light.skyRGB=V{.050f,.060f,.066f};
        r.light.rim=unit(at(V{.6f,1.8f,6.9f})-mid);r.light.rimRGB=V{.10f,.62f,.24f}*.8f;
        r.spot(at(V{.35f,3.1f,3.3f}),at(V{-1.4f,0,4.4f}),49,40,V{1.0f,1.04f,1.10f}*1.1f,5200,0,.25f,.6f);
        r.spot(at(V{.2f,1.75f,6.86f}),at(V{-1.95f,1.2f,5.9f}),64,40,V{.16f,1.0f,.40f}*.9f,1900,0,.35f,.5f);
        return r.light;
    }
};
// The three as the lamp sees them (S1_KEY in v1.ts: where it hangs, where it aims, its angle), black on nothing: v1.ts puts
// the pictures in front of that lamp, so their shadows lie on the floor under their own feet.
struct LeavingShade:Leaving {
    LeavingShade():Leaving(EVERYBODY){}
    // The wall ends the room: whoever is through the door is squashed into its opening, so no shadow of theirs lands on this side.
    void build(Mesh& g,int k,float t)override{
        const size_t first=g.v.size();Leaving::build(g,k,t);
        const V a=at(V{HINGE+.04f,0,7}),b=at(V{HINGE+.86f,0,7});
        for(size_t i=first;i<g.v.size();i++){auto& p=g.v[i].p;if(p.z>a.z){p.z=a.z;p.x=std::clamp(p.x,a.x,b.x);}}
    }
    Lens lens(float)override{
        Lens l;l.eye=at(V{.35f,3.1f,3.3f});l.target=at(V{-1.4f,0,4.4f});l.focus=len(l.eye-l.target);
        l.width=2*tanf(.85f)*l.focus;l.aperture=45;return l; // as wide as a small panel of light: near the feet a sharp shadow, soft at the head
    }
    Light light(float,const Lens&)override{Rig r;r.light.keyRGB=r.light.skyRGB=r.light.rimRGB=V{};return r.light;}
};
} // namespace jf::numbers
