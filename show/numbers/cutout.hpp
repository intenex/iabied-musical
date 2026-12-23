#pragma once
// CUTOUTS: performers filmed for a shot that lives in a three.js film (src/cinema/). The page writes its camera down
// (render/lens.ts → lenses/NAME-LOOK.txt); this films the performers from that same spot, on nothing, with a matte
// (JF_CUTOUT=1), and src/cinema/kit/cutout.ts stands the pictures in the scene. See docs/numbers.md, "Cutouts".
#include "company.hpp"
#include "stage.hpp"

namespace jf::numbers {
struct Cutout:Show {
    // Where the performers' stage stands in the film's world: its origin (m), which way it is turned (radians: the way a
    // performer at yaw 0 faces, from +z towards +x), and how many millimetres of stage go to a metre of the film. Our
    // people are a little shorter than life, so 880 makes them as tall as the film's.
    V origin;float turned=0,per=880;
    string name;
    vector<std::array<float,10>> seen;int first=0,one=0,last=0; // the shot's first and last frame
    Cutout(const string& n,V o,float turn,float scale=880):origin(o),turned(turn),per(scale),name(n){}
    V dir(V d)const{return rot(d,Y,-turned);}
    V at(V p)const{return dir(p-origin)*per;}            // a place in the film's world (m) on this stage (mm)
    V at(float x,float z)const{return at(V{x,origin.y,z});}
    void read(){
        std::ifstream in("show/numbers/lenses/"+name+(aspect>1?"-wide":"-tall")+".txt");
        if(!in)throw std::runtime_error("No camera for "+name+": run render/lens.ts");
        for(string row;std::getline(in,row);){
            std::istringstream s(row);int f;s>>f;std::array<float,10> a;for(float& v:a)s>>v;
            if(seen.empty())first=f;
            seen.push_back(a);
        }
        // The page's cuts are where its camera jumps: nobody moves it two metres in a frame. from and to are often a few
        // frames wide of them, and then half the shutter of the shot's last picture saw the next shot, and nobody in it.
        const auto cut=[&](int i){const auto &a=seen[i-1],&b=seen[i];return len(V{b[0]-a[0],b[1]-a[1],b[2]-a[2]})>2;};
        const int n=int(seen.size()),mid=std::clamp(int((from+to)*15)-first,0,n-1);
        for(one=mid;one>0&&!cut(one);)one--;
        for(last=mid;last+1<n&&!cut(last+1);)last++;
        one=std::max(one+first,int(ceilf(from*30-1e-2f)));last=std::min(last+first,int(ceilf(to*30-1e-2f))-1);
    }
    float metre()const override{return per;}
    float from=0,to=0; // seconds of the film this shot fills
    float duration()const override{return to+1;}
    int shot(float)override{return 0;}
    Lens lens(float t)override{
        if(seen.empty())read();
        // Never past a cut: the frames before the first and after the last belong to other shots.
        int i=std::clamp(std::clamp(int(floorf(t*30+1e-2f)),one,last)-first,0,int(seen.size())-1);
        const auto& a=seen[i];
        V q{a[3],a[4],a[5]};float w=a[6];
        auto spin=[&](V v){V c=cross(q,v)*2.f;return v+c*w+cross(q,c);};
        V back=dir(spin(Z)),up=dir(spin(Y));
        Lens l;l.eye=at(V{a[0],a[1],a[2]});
        const float far=a[8]*per;
        l.target=l.eye-back*far;l.focus=far;
        l.width=2*tanf(a[7]*deg*.5f)*aspect*far;
        l.aperture=far>8000?0:a[9]*per; // nothing is painted nine metres off: past that the empty picture would blur over the people
        Frame flat=Frame::look(l.eye,back);
        l.roll=atan2f(-dot(up,flat.x),dot(up,flat.y));
        return l;
    }
};
// A mug in a fist.
inline void mug(Mesh& g,const Pose& p,int hand,V colour,V tea={.16f,.08f,.04f}){
    const Frame& w=p.bone[hand?WRIST_R:WRIST_L];float s=hand?1.f:-1.f;
    // Upright whatever the hand does, its handle to the fingers.
    V o=w.at({s*10,-46,74});
    Frame f;f.y=Y;f.x=unit(V{w.z.x,0,w.z.z},X);f.z=cross(f.x,f.y);f.o=o-Y*46;
    Scope _(g,f);Craft c(g);
    c.spin({0,0,0},{{0,0},{34,0},{38,3},{39.5f,12},{39.5f,88},{38.5f,91},{36.5f,91},{35.5f,86},{35,14},{0,12}},Paint(colour,GLAZE,.25f),40);
    c.cylinder({0,76,0},35,1,Paint(tea,GLAZE,.15f),30);
    g.tube(26,10,[](float u){float a=(u-.5f)*pi*1.06f;return four(V{-(38+27*cosf(a)),46+27*sinf(a),0},5.6f);},Paint(colour,GLAZE,.25f));
}
} // namespace jf::numbers
