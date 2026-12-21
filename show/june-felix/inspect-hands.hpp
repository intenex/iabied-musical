#pragma once
#include "inspect-mesh.hpp"

namespace jf::inspect {
// Keep the actual draw order, including the joins between the palm,
// thumb and wrist. Two levels of bounds cull whole strips before the
// segment tests. No convex hulls or stick proxies for finger contact.
struct Skin {
    struct Group {
        vector<Cell> quads;
        vector<Bounds> tiles,rows;
        Bounds box;
        static constexpr int tile=6,row=16;
        void reset(){
            quads.clear();tiles.clear();rows.clear();box={};
        }
        void add(const Mesh& g,int chart,size_t start,size_t end){
            for(size_t at=start;at<end;at+=6){
                if(quads.size()%(row*tile)==0)rows.emplace_back();
                if(quads.size()%tile==0)tiles.emplace_back();
                auto& face=quads.emplace_back();
                face.x=chart;
                face.y=int((at-start)/6);
                int n=0;
                for(int k:{0,1,2,5}){
                    V p=face.v[n++]=g.v[g.tri[at+k]].p.xyz;
                    face.box.add(p);tiles.back().add(p);rows.back().add(p);box.add(p);
                }
            }
        }
        template<class Hit> void test(const Group& b,bool joined,Hit hit)const{
            if(!box.meets(b.box))return;
            for(size_t a=0;a<rows.size();a++){
                if(!rows[a].meets(b.box))continue;
                for(size_t c=0;c<b.rows.size();c++){
                    if(!rows[a].meets(b.rows[c]))continue;
                    for(size_t i=a*row;i<std::min((a+1)*row,tiles.size());i++){
                        if(!tiles[i].meets(b.rows[c]))continue;
                        for(size_t j=c*row;j<std::min((c+1)*row,b.tiles.size());j++){
                            if(!tiles[i].meets(b.tiles[j]))continue;
                            for(size_t u=i*tile;u<std::min((i+1)*tile,quads.size());u++){
                                const auto& p=quads[u];
                                if(!p.box.meets(b.tiles[j]))continue;
                                for(size_t v=j*tile;v<std::min((j+1)*tile,b.quads.size());v++){
                                    const auto& q=b.quads[v];
                                    if(!p.box.meets(q.box))continue;
                                    if(!(cuts(p,q)||cuts(q,p)))continue;
                                    // At the web, two different grids
                                    // have vertices welded in common.
                                    if(!joined||!adjacent(p,q))hit(p,q);
                                }
                            }
                        }
                    }
                }
            }
        }
    };
    Group parts[6];
    void reset(){for(auto& part:parts)part.reset();}
    // The nail and cuticle intentionally meet their own bed.
    // Keep them in the test against every other finger.
    template<class Hit> void test(const Skin& b,Hit hit)const{
        for(int i=0;i<6;i++)for(int j=this==&b?i+1:0;j<6;j++)
            parts[i].test(b.parts[j],this==&b,[&](const auto& a,const auto& c){hit(i,j,a,c);});
    }
};
} // namespace jf::inspect
