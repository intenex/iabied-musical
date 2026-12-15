#pragma once
#include "geometry.hpp"
#include <fstream>
#include <numeric>

namespace jf {
// One patch per light chart. Reparameterize by accumulated edge length
// rather than uniform grid index, so a small bevel gets less space than a
// clear panel. Half-texel inset lets linear filtering stop at a hard crease.
struct Irradiance {
    static constexpr uint32_t version=0x4a460403;
    static constexpr int width=4096;
    int height=0;
    uint64_t signature=0;
    struct Tile {
        Mesh::Chart patch;
        int w,h,x=0,y=0;
        vector<float> row,col;
    };
    struct Point {Q pos,n;};
    vector<Tile> tiles;
    vector<P> coord;
    static constexpr const char *path="out/june-felix/light.bin";
    struct Header {
        uint32_t version,w,h,count,samples;
        uint64_t signature;
    };
    static uint64_t fingerprint(const Mesh& m){
        uint64_t h=1469598103934665603ULL;
        auto add=[&](const void* data,size_t n){
            auto bytes=static_cast<const uint8_t*>(data);
            for(size_t k=0;k<n;k++){h^=bytes[k];h*=1099511628211ULL;}
        };
        add(m.v.data(),m.v.size()*sizeof(Vertex));
        add(m.tri.data(),m.tri.size()*sizeof(uint32_t));
        return h;
    }
    using Scale=float (*)(const Mesh&,Mesh::Chart);
    void layout(const Mesh& m,float density,Scale size=nullptr){
        signature=fingerprint(m);
        coord.resize(m.v.size());
        for(auto patch:m.charts){
            auto [base,nu,nv]=patch;
            int stride=nu+1;
            auto& a=m.v[base];
            // Sky, building silhouettes, window lights, bare bulbs.
            int kind=int(a.p.w)%32;
            if(!size&&(kind==LAMP||kind==SKY||kind==BLOCK||kind==NEIGHBOUR))continue;
            float step=density*(size?size(m,patch):1.f);
            if(step<=0)continue;
            auto grid=[&](int n,int j,int da,int db){
                vector<float> c(n+1);
                for(int i=1;i<=n;i++){
                    float z=.001f;
                    for(int k=0;k<=j;k++){
                        int q=base+i*da+k*db;
                        z=std::max(z,len(m.v[q].p.xyz-m.v[q-da].p.xyz));
                    }
                    c[i]=c[i-1]+z;
                }
                return c;
            };
            auto u=grid(nu,nv,1,stride),v=grid(nv,nu,stride,1);
            auto div=[&](float d){return std::clamp(int(ceilf(d/step))+1,2,1060);};
            int w=div(u.back()),h=div(v.back());
            tiles.push_back({patch,w,h,0,0,std::move(u),std::move(v)});
        }
        std::stable_sort(tiles.begin(),tiles.end(),[](auto& a,auto& b){return a.h>b.h;});
        int y=0,x=0;
        for(auto& tile:tiles){
            if(x+tile.w>width){x=0;y=height;}
            tile.x=x;tile.y=y;x+=tile.w;
            height=std::max(height,y+tile.h);
        }
        height=(height+15)&~15;
        if(height>8192)throw std::runtime_error("Light atlas too large");
        for(auto& tile:tiles){
            auto [base,nu,nv]=tile.patch;
            for(int j=0;j<=nv;j++)for(int i=0;i<=nu;i++){
                float x=tile.x+.5f+(tile.w-1)*tile.row[i]/tile.row.back();
                float y=tile.y+.5f+(tile.h-1)*tile.col[j]/tile.col.back();
                coord[base+i+j*(nu+1)]=P{x/width,y/height};
            }
        }
    }
    void rasterize(const Mesh& m,Point* dst)const{
        std::fill_n(dst,size_t(width)*height,Point{});
        for(auto& tile:tiles){
            auto [base,nu,nv]=tile.patch;
            int stride=nu+1;
            auto param=[](const vector<float>& c,int i,int n){
                float v=c.back()*i/(n-1);
                int k=int(std::upper_bound(c.begin(),c.end()-1,v)-c.begin())-1;
                return P{float(k),ramp(c[k],c[k+1],v)};
            };
            vector<P> u(tile.w);
            for(int i=0;i<tile.w;i++)u[i]=param(tile.row,i,tile.w);
            for(int j=0;j<tile.h;j++){
                auto v=param(tile.col,j,tile.h);
                for(int i=0;i<tile.w;i++){
                    int k=base+int(u[i].x)+int(v.x)*stride;
                    auto lerp=[&](Q Vertex::*member){
                        return mix(mix(m.v[k].*member,m.v[k+1].*member,u[i].y),
                                   mix(m.v[k+stride].*member,m.v[k+stride+1].*member,u[i].y),v.y);
                    };
                    V p=lerp(&Vertex::p).xyz,n=unit(lerp(&Vertex::n).xyz);
                    int at=tile.x+i+width*(tile.y+j);
                    dst[at]=Point{four(p,1),four(n,float(base)+1)};
                }
            }
        }
    }
    Header read(std::ifstream& file,const Mesh& room){
        Header head{};
        file.read(reinterpret_cast<char*>(&head),sizeof(head));
        if(!file||head.version!=version||head.w!=width||head.h>8192||head.h==0||
           head.count!=room.v.size()||head.signature!=fingerprint(room))
            throw std::runtime_error("Missing or stale room lighting. Run out/june-felix/lighting.");
        coord.resize(head.count);
        file.read(reinterpret_cast<char*>(coord.data()),head.count*sizeof(P));height=head.h;
        if(!file)throw std::runtime_error("Truncated room lighting");
        return head;
    }
};
} // namespace jf
