#pragma once
// Playback for a staged song: builds every performer, the set and the props for a frame, finds each vertex's speed for
// the shutter, and hands the lens and the lights to the renderer.
#include "puppet.hpp"
#include "lights.hpp"
#include <future>

namespace jf::numbers {
struct Picture {
    Mesh mesh;int index=-1;
    vector<size_t> lengths;
    Lens lens;Light light;int shot=-1;
};
// The shape of the picture a show is about to open for. Set it before open(): choreography may differ between a wide and a tall picture.
inline float OPENING=16/9.f;
struct Show {
    float aspect=OPENING;
    Q white{};                                      // atlas position of a white patch: with it, every LAMP is lit from within
    virtual ~Show()=default;
    virtual float duration()const=0;
    virtual int cast()const=0;                      // performers and other parts built in parallel
    virtual void build(Mesh& g,int part,float t)=0; // one part; its vertex count may not change within a shot
    virtual Lens lens(float t)=0;
    virtual Light light(float t,const Lens& lens)=0;
    virtual int shot(float t)=0;                    // changes at a cut
    virtual float metre()const{return 1000;}         // of the film a cutout is made for
};
struct Reel {
    Show& show;
    Picture frames[3];
    Exposure exposure;
    vector<Mesh> parts;
    float fps=30;
    Reel(Show& s,int samples):show(s),parts(s.cast()){
        if(samples>=4)exposure.shutter=.45f;
    }
    // The moment a frame shows. Scenery and light cues are written against the same words as the cuts, a hair before or after them
    // (LEAVE-.11 for a cut at LEAVE-.10): read exactly on a frame, such a cue can land one frame off its cut, and the shot opens
    // on a flash of the old set or ends on one of the new. So the first frame of a shot is read a little late, the last a little early.
    static constexpr float SLIP=.012f;
    float moment(int i){
        const float t=i/fps;const int s=show.shot(t);
        const bool first=i>0&&show.shot((i-1)/fps)!=s,last=show.shot((i+1)/fps)!=s;
        return first==last?t:first?t+SLIP:std::max(0.f,t-SLIP);
    }
    Picture& frame(int i){
        i=std::max(0,i);
        Picture& out=frames[i%3];
        if(out.index==i)return out;
        out.index=i;out.shot=show.shot(i/fps);
        const float t=moment(i);
        out.lens=show.lens(t);out.light=show.light(t,out.lens);
        int n=show.cast();
        std::atomic<int> next{0};
        auto work=[&]{for(int k;(k=next++)<n;){parts[k].reset();show.build(parts[k],k,t);}};
        vector<std::future<void>> jobs;
        for(int k=0;k<std::min(n,7);k++)jobs.push_back(std::async(std::launch::async,work));
        for(auto& j:jobs)j.get();
        out.lengths.assign(n,0);
        out.mesh.reset();
        for(int k=0;k<n;k++){out.lengths[k]=parts[k].v.size();if(!parts[k].v.empty())out.mesh.append(parts[k]);}
        if(show.white.w>0)for(auto& v:out.mesh.v)if(int(v.p.w)==LAMP){
            float k=std::max(v.c.x,std::max(v.c.y,std::max(v.c.z,.001f)));
            v.c.xyz=V(v.c.xyz)/k;v.p.w=DISPLAY;v.uv=Q{show.white.x,show.white.y,show.white.z,k};
        }
        return out;
    }
    Picture& prepare(int i){
        auto& b=frame(i);
        if(exposure.shutter==0)return b;
        auto &a=frame(i-1),&c=frame(i+1);
        exposure.before=a.shot==b.shot?a.lens:b.lens;exposure.after=c.shot==b.shot?c.lens:b.lens;
        exposure.prior=a.shot==b.shot?a.light:b.light;exposure.next=c.shot==b.shot?c.light:b.light;
        auto& v=exposure.velocity;v.assign(b.mesh.v.size(),V{});
        size_t ai=0,bi=0,ci=0;
        for(size_t k=0;k<b.lengths.size();k++){
            size_t n=b.lengths[k];
            const Picture* pa=a.shot==b.shot&&a.lengths[k]==n?&a:nullptr;
            const Picture* pc=c.shot==b.shot&&c.lengths[k]==n?&c:nullptr;
            if(n&&(pa||pc))for(size_t j=0;j<n;j++){
                V here=b.mesh.v[bi+j].p.xyz;
                V from=pa?V(pa->mesh.v[ai+j].p.xyz):here,to=pc?V(pc->mesh.v[ci+j].p.xyz):here;
                V vel=(to-from)*(pa&&pc?.5f:1.f);
                v[bi+j]=dot(vel,vel)<sq(260)?vel:V{};
            }
            ai+=a.lengths[k];bi+=n;ci+=c.lengths[k];
        }
        return b;
    }
};
} // namespace jf::numbers
