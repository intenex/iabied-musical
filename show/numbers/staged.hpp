#pragma once
// What every staged song shares: a list of shots, a lighting plot, and the lens that follows them.
#include "company.hpp"

namespace jf::numbers {
struct Staged:Show {
    struct View {V at;float width;float yaw=0,pitch=.04f,push=0;V drift{};}; // centre, width in mm, angles, how far it creeps in and slides
    struct Shot {float t;int cast;View wide,tall;float iris=0;};             // cast: one bit per performer
    struct State {float t,fade;V key,cloth,right,left,sky;float haze,spill=.25f;};
    vector<Shot> shots;
    vector<State> states;
    float length=0;
    void shoot(float t,int cast,View wide,View tall,float iris=0){shots.push_back({t,cast,wide,tall,iris});}
    void cue(State s,float t,float fade){s.t=t;s.fade=fade;states.push_back(s);}
    void settle(){std::stable_sort(shots.begin(),shots.end(),[](auto& a,auto& b){return a.t<b.t;});std::stable_sort(states.begin(),states.end(),[](auto& a,auto& b){return a.t<b.t;});}
    vector<float> cutting()const{vector<float> v;for(auto& s:shots)v.push_back(s.t-.0101f);return v;}
    State state(float t)const{
        State s=states[0];
        for(auto& n:states){
            if(t<n.t)break;
            float w=n.fade<.07f?1:smooth(sat((t-n.t)/n.fade)); // under two frames it's a switch: a shot must not open half in the light of the last one
            s.key=mix(s.key,n.key,w);s.cloth=mix(s.cloth,n.cloth,w);s.right=mix(s.right,n.right,w);s.left=mix(s.left,n.left,w);
            s.sky=mix(s.sky,n.sky,w);s.haze=mix(s.haze,n.haze,w);s.spill=mix(s.spill,n.spill,w);
        }
        return s;
    }
    // The last cue puts the house out. The picture goes all the way to black with it: with every lamp off, the glow skin has
    // of its own is a red face with hollow eyes. Multiply the exposure by this (not in No. 09, whose podium stays lit).
    float lampsOut(float t)const{const State& e=states.back();return e.key.x>.01f?1:1-ss(e.t+e.fade*.25f,e.t+e.fade,t);}
    float duration()const override{return length;}
    int shot(float t)override{int i=0;while(i+1<int(shots.size())&&shots[i+1].t<=t+.0101f)i++;return i;}
    const View& view(int i)const{return aspect>1?shots[i].wide:shots[i].tall;}
    Lens lens(float t)override{
        int i=shot(t);const Shot& s=shots[i];
        float end=i+1<int(shots.size())?shots[i+1].t:length,u=sat((t-s.t)/(end-s.t));
        const View& v=view(i);
        Lens l;float width=v.width*(1-v.push*u),far=std::max((aspect>1?1.75f:3.1f)*width,1900.f);
        V at=v.at+v.drift*smooth(u);
        l.target=at;l.eye=at+far*V{sinf(v.yaw)*cosf(v.pitch),sinf(v.pitch),cosf(v.yaw)*cosf(v.pitch)};
        l.width=width;l.focus=far;l.aperture=s.iris>0?s.iris:(width<1600?26:width<3000?16:9);
        return l;
    }
};
} // namespace jf::numbers
