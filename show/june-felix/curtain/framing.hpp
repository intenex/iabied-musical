#pragma once
#include "../camera.hpp"

namespace jf::curtain {
// Keep the street together for indirect light and sun rays. For the
// picture, reject groups of triangles wholly outside the four sides of
// the gate. The group order stays the same, even in reflected views.
struct Framing {
    struct Range {
        V center,half;
        size_t first,end;
    };
    vector<Range> groups;
    bool all=false;
    void collect(const Mesh& street,size_t first){
        constexpr size_t stride=3*1384;
        groups.clear();
        all=getenv("JF_NO_CULL")!=nullptr;
        for(size_t a=0;a<street.tri.size();a+=stride){
            V lo=vec(1e8f),hi=vec(-1e8f);
            size_t end=std::min(street.tri.size(),a+stride);
            bool sky=false;
            for(size_t j=a;j<end;j++){
                auto& vert=street.v[street.tri[j]];
                V p=vert.p.xyz;
                sky|=int(vert.p.w)%32==SKY;
                lo=simd_min(lo,p);hi=simd_max(hi,p);
            }
            // The exterior skybox follows the viewer beyond the
            // end of the block. Always submit its twelve triangles.
            if(sky){lo=vec(-1.e7f);hi=-lo;}
            // The largest allowed gust at a leaf tip is under 80 mm.
            groups.push_back({(lo+hi)*.5f,(hi-lo)*.5f+vec(96),a+first,end+first});
        }
    }
    void draw(id<MTLRenderCommandEncoder> enc,id<MTLBuffer> stream,const Params& u)const{
        V dx=u.right.xyz*(2*u.eye.w/u.right.w);
        V dy=u.up.xyz*(2*u.eye.w/u.up.w);
        V back=u.back.xyz;
        V plane[]={dx-back*(1+2/u.film.x),-dx-back*(1+2/u.film.x),
                   dy-back*(1+2/u.film.y),-dy-back*(1+2/u.film.y)};
        auto visible=[&](const Range& block){
            if(all)return true;
            V d=block.center-u.eye.xyz;
            for(V n:plane)if(dot(d,n)+dot(simd_abs(n),block.half)<0)return false;
            return true;
        };
        size_t start=0,end=0;
        auto flush=[&]{
            if(end<=start)return;
            [enc drawIndexedPrimitives:MTLPrimitiveTypeTriangle indexCount:end-start
                         indexType:MTLIndexTypeUInt32 indexBuffer:stream indexBufferOffset:start*sizeof(uint32_t)];
        };
        for(auto& g:groups)if(visible(g)){
            // Avoid a separate GPU draw just to omit one small batch.
            if(!end||g.first-end>3*3400){
                flush();
                start=g.first;
            }
            end=g.end;
        }
        flush();
    }
};
} // namespace jf::curtain
