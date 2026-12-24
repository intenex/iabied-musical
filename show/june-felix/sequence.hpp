#pragma once
#include "wardrobe.hpp"
#include "apartment.hpp"
#include "coverage.hpp"
#include "direction.hpp"
#include "../figure/figure.hpp"
#include <future>

namespace jf {
// Reconstruct both sides of the shutter at the start of a render, including
// a partial export. Never use the previous *requested* pose as velocity.
struct SampledFrame {
    Mesh mesh;
    int index=-1;
    std::array<size_t,5+COUNT> lengths{};
    std::array<LipRows,4> lips{};
    Lens lens;
    Light light;
};
struct Book {
    using Camera=Coverage;
    static void prepare(Take& take){rehearse(take);}
    static void dress(Mesh& g,const Action& a){Apartment(g).action(a);}
};

template<class Scene> struct Playback {
    Take take;
    typename Scene::Camera cam;
    SampledFrame frames[3];
    Mesh body[4];
    std::unique_ptr<Take> before; // the opening runs straight into scene 1
    vector<figure::Filmed> cast;
    Exposure exposure;
    explicit Playback(string id,float aspect,int samples):take(id),cam(take,aspect){
        Scene::prepare(take);
        if(id=="01"&&figure::on()){before=std::make_unique<Take>("00");Scene::prepare(*before);}
        if(figure::on())for(int j=0;j<4;j++)cast.emplace_back(take,j,before.get());
        // The light transport pass follows a coarser tessellation of the
        // same animated patches. No extra skinned character copy is needed.
        for(auto& bodyMesh:body)bodyMesh.charted=true;
        for(auto& sample:frames)sample.mesh.charted=true;
        if(samples>=4){
            const char* override=getenv("JF_SHUTTER");
            exposure.shutter=override?std::clamp(float(atof(override)),0.f,1.f):.42f;
        }
    }
    // For checking a face: JF_LOOK="who yaw pitch width [distance [height]]" walks the camera round one head (degrees from its front,
    // the rest in mm; a height of 35 looks at the mouth).
    static Lens around(const Action& a,Lens lens){
        static const char* look=getenv("JF_LOOK");int who;float yaw,pitch,wide,far=900,high=0;
        if(!look||sscanf(look,"%d %f %f %f %f %f",&who,&yaw,&pitch,&wide,&far,&high)<4)return lens;
        const Frame& h=a.actor[who].bone[HEAD];const float y=yaw*pi/180,p=pitch*pi/180;
        lens.target=h.o+unit(h.y)*high+unit(h.z)*135;
        lens.eye=lens.target+(unit(h.z)*cosf(y)*cosf(p)+unit(h.x)*sinf(y)*cosf(p)+unit(h.y)*sinf(p))*far;
        lens.width=wide;lens.focus=0;lens.aperture=.01f;lens.roll=0;return lens;
    }
    SampledFrame &frame(int i){
        i=std::clamp(i,0,int(take.frames.size())-1);
        SampledFrame& out=frames[i%3];
        if(out.index==i)return out;
        auto& a=take.at(i);
        out.index=i;
        out.lens=around(a,cam.cover(a));
        out.light=cam.lights(a,out.lens);
        out.lengths={};
        Mesh& g=out.mesh;
        g.reset();
        std::future<void> jobs[4];
        for(int j=0;j<4;j++)if(a.actor[j].visible)
            jobs[j]=std::async(std::launch::async,[&,j]{
                body[j].reset();
                if(!cast.empty())cast[j].build(body[j],i,&out.lips[j]);
                else Costume(body[j],Role(j),a.actor[j]).build(true,&out.lips[j]);
            });
        for(int j=0;j<4;j++)if(jobs[j].valid()){
            jobs[j].get();
            out.lengths[j]=body[j].v.size();
            g.append(body[j]);
        }
        std::array<size_t,COUNT> props{};
        Props(g).build(a,take.id=="00",&props);
        std::copy(props.begin(),props.end(),out.lengths.begin()+4);
        size_t start=g.v.size();
        Scene::dress(g,a);
        out.lengths.back()=g.v.size()-start;
        return out;
    }
    SampledFrame& prepare(int i){
        if(i<0||i>=int(take.frames.size()))throw std::runtime_error("Frame out of bounds");
        auto& b=frame(i);
        if(exposure.shutter==0)return b;
        auto& a=frame(i-1);
        auto& c=frame(i+1);
        auto lens=[&](const SampledFrame& s){
            // Guard additional cuts made inside a single script cue.
            if(cam.shot(take.at(i)).start!=cam.shot(take.at(s.index)).start||
               dot(b.lens.frame().z,s.lens.frame().z)<.966f||
               fabsf(s.lens.width/b.lens.width-1)>.075f||
               len(b.lens.eye-s.lens.eye)>.14f*b.lens.width)return b.lens;
            return s.lens;
        };
        exposure.before=lens(a);exposure.after=lens(c);
        exposure.prior=a.light;exposure.next=c.light;
        auto& v=exposure.velocity;
        v.resize(b.mesh.v.size());
        size_t ai=0,bi=0,ci=0;
        for(size_t k=0;k<b.lengths.size();k++){
            size_t n=b.lengths[k];
            if(n&&a.lengths[k]==n&&c.lengths[k]==n){
                for(size_t j=0;j<n;j++){
                    V vel=.5f*(c.mesh.v[ci+j].p.xyz-a.mesh.v[ai+j].p.xyz);
                    v[bi+j]=dot(vel,vel)<sq(185)?vel:V{};
                }
                if(k<4&&b.lips[k].top){
                    auto skull=[&](const SampledFrame& s){return take.at(s.index).actor[k].bone[HEAD];};
                    b.lips[k].expose(b.mesh,v,bi,{skull(a),skull(b),skull(c)});
                }
            }else{
                std::fill_n(v.begin()+bi,n,V{});
                if(k<4&&n&&a.lengths[k]&&c.lengths[k])
                    throw std::runtime_error("Actor topology changed during exposure");
            }
            ai+=a.lengths[k];bi+=n;ci+=c.lengths[k];
        }
        return b;
    }
};
using Sequence=Playback<Book>;
} // namespace jf
