#pragma once
#include "edit.hpp"
#include "front-room.hpp"
#include "arcade.hpp"
#include "neighbourhood.hpp"
#include "bays.hpp"
#include "planter.hpp"
#include "ironwork.hpp"
#include "oriel.hpp"
#include "planes.hpp"
#include "motors.hpp"
#include "bicycle.hpp"

namespace jf::curtain {
struct Street : Interior {
    using Interior::Interior;
    Paint tile{0x984933,BLOCK,.84f},stone{0xd7bd9b,WALL,.76f};
    void trim(){
        box({0,843,-68},{2032,141,318},11,stone,2);
        box({0,737,-7},{1890,96,191},6,stone.tint(.94f));
        box({0,2368,-12},{2110,148,239},9,stone,2);
        box({0,2470,-31},{2177,49,244},6,stone);
        // Drip edge, recessed bead, stepped hood and a raised keystone.
        box({0,811,-213},{2051,36,57},5,stone.tint(.89f));
        box({0,901,-212},{2089,37,83},5,stone);
        box({0,2324,-124},{2174,42,54},5,stone.tint(.84f));
        box({0,2416,-156},{2184,37,64},5,stone);
        box({0,2518,-78},{2245,55,254},6,stone);
        box({0,2376,-166},{212,198,46},4,stone.tint(.951f));
        box({0,2483,-181},{258,44,56},4,stone);
        box({0,2378,-193},{152,113,18},5,stone.tint(1.06f));
        for(float s:{-1.f,1.f}){
            box({s*974,1608,-83},{86,1402,49},5,stone.tint(.935f));
            box({s*1018,1608,-104},{26,1409,44},5,stone);
            box({s*961,2216,-87},{193,98,136},6,stone);
            box({s*961,2276,-74},{237,47,189},6,stone);
            box({s*955,955,-61},{196,91,152},6,stone);
            box({s*964,1608,16},{129,1403,212},8,stone);
            box({s*899,1606,134},{43,1405,271},6,stone.tint(.807f));
            box({s*724,708,-63},{145,245,159},8,stone.tint(.94f));
            box({s*728,772,-157},{201,103,83},8,stone);
        }
    }
    void row(int floor,int col){
        Scope at(g,Frame{{-750.f+3000*col,3200.f*floor,front}});
        Paint brick=tile.tint(.993f);
        for(float s:{-1.f,1.f})box({s*1200,1600,85},{600,3200,170},0,brick);
        if(col==0&&floor==0){
            box({0,2963,85},{1800,474,170},0,brick);
            return;
        }
        box({0,450,85},{1800,900,170},0,brick);
        box({0,2750,85},{1800,900,170},0,brick);
        box({0,103,-38},{3000,218,98},3,stone);
        box({0,269,-8},{3000,111,93},4,stone.tint(.74f));
        box({0,310,-47},{3000,36,138},3,stone);
        box({0,173,-94},{3000,49,58},4,stone.tint(.939f));
        box({0,63,-87},{3000,36,51},4,stone.tint(.731f));
        box({0,13,-94},{3000,31,63},4,stone);
        trim();
        int seed=(floor+4)*7+col;
        if(col||!(floor==0||floor==-1))Bay(g).build(floor,col,seed);
        if((floor==0&&col==-1)||(floor==-1&&col==1)||(floor==-2&&col==-2)||
           (floor==1&&col==0)||(floor==2&&col==-2)||(floor==3&&col==1))
            Planter(g).build(seed);
    }
    void build(){
        for(int f=-2;f<=3;f++)for(int col=-2;col<=2;col++)row(f,col);
        Oriel(g).build();
        FrontRoom(g).build();
        Ironwork(g).build();
        Pavement(g).build();
        Arcade(g).build();
        WalkUps(g).build();
        PlaneTree(g).row();
        Motors(g).build();
        Bicycle(g).build();
        box({0,0,0},{91000,85100,90520},0,Paint(0x7ebfea,SKY));
    }
};
// The long hall behind the door in the interior set includes a return
// 1.2 m beyond the line of the facade. Fit the outboard end into the
// blind bay, preserving the original door, lights and baked coordinates.
inline void fitInterior(Mesh& room,const Interior::WindowParts& parts){
    if(parts.end<=parts.ledge||parts.end>room.v.size())throw std::logic_error("Missing casement");
    for(auto& v:room.v){
        Q& p=v.p;
        size_t i=&v-room.v.data();
        if(i>=parts.wall&&i<parts.skirt){
            p.z=-2292-oriel+(p.z+2352)*.498f;
            continue;
        }
        if(i>=parts.skirt&&i<parts.board){
            // Retain the long piece of skirting to the right of the bay.
            p.x=162+(p.x+2085.5f)*.394f;
            continue;
        }
        // Only the hallway projects through the north wall. The
        // original floor extends to z=-2447.5, inside that wall.
        // Moving even one corner of that quad would drag the baked
        // shadows of the doormat and bench across the parquet.
        if(i>=parts.wall&&p.x>=2001&&p.z< -2060)p.z=-2060+.165f*(p.z+2060);
        // Shorten the landing by the thickness of the return. This
        // leaves the oak panels in front of the adjoining apartment
        // and retains the full depth of its cabinets and curtains.
        // Keep the wall light clear of Felix's fingertips. Frame it
        // against the space to the left of the travel print.
        if(p.x>4058&&p.x<4280&&p.y>1431&&p.y<1856&&fabsf(p.z+518)<112){
            p.z+=223;
            p.y+=118;
        }
        if(p.x>3370)p.x-=377*ss(3370,4000,p.x);
        // Warm oak wainscot and a lighter walnut landing to read
        // Ada's red soles beyond the unlit edge of the parquet.
        if(i>=parts.wall&&p.x>2249&&p.y< -5&&p.y> -92&&int(p.w)%32==WOOD)v.c.xyz*=1.43f;
        if(p.x>3675&&p.y>0&&p.y<831)v.c.xyz*=1.27f;
        if(i<parts.ledge||i>=parts.end)continue;
        if(i>=parts.appliance){
            p.z=-2221-oriel+(p.z+2182)*.571f;
            continue;
        }
        if(i>=parts.pots[0]){
            // The original cuttings share the two narrow corner shelves.
            static constexpr V old[]={{-1457,914,-2198},{-1250,914,-2195},
                                      {-221,914,-2184},{-5,914,-2197}};
            static constexpr V now[]={{-1569,914,-2846},{-1452,914,-2857},
                                      {-41,914,-2854},{63,914,-2828}};
            static constexpr float scale[]={.536f,.597f,.507f,.778f};
            int k=i>=parts.pots[3]?3:i>=parts.pots[2]?2:i>=parts.pots[1]?1:0;
            p.xyz=now[k]+(p.xyz-old[k])*scale[k];
            continue;
        }
        if(p.y<915&&p.z>-2263)p.z=-2263+(p.z+2263)*.057f;
        // The two lower dividers move with the casement below the
        // transom. Keep their header tenons just inside the top rail.
        if(p.z<=-2234&&p.z>=-2371&&p.y>889&&p.y<1875&&
           (fabsf(p.x+1050)<44||fabsf(p.x+450)<44))
            p.y=1843+.023f*(p.y-905);
        // Gather the two curtains as the neighbours come to the window.
        p.z-=oriel;
        if(int(p.w)%32!=CLOTH||p.y<958||p.y>2191||p.z< -2262-oriel||p.z> -2150-oriel)continue;
        float s=p.x< -750?-1:1;
        float dist=s*(p.x+750);
        if(dist<600||dist>896)continue;
        float tie=bell((p.y-1404)/434);
        float scale=.743f-.431f*tie;
        float slope=s*(dist-877)*.862f*(p.y-1404)*tie/sq(434);
        p.x=-750+s*(877+(dist-877)*scale);
        v.n.xyz=unit(V{v.n.x/scale,v.n.y-slope*v.n.x/scale,v.n.z});
    }
}
// Spend atlas space on the shelf, windows, pavement and door instead
// of the rear faces of the distant skyline. Zero selects the far shader.
inline constexpr auto streetMap="out/june-felix/street.bin";
inline float texel(const Mesh& m,Mesh::Chart chart){
    auto a=m.v[chart.base];
    int material=int(a.p.w)%32;
    if(material==SKY||material==LAMP||material==GLASS)return 0;
    V p=(a.p.xyz+m.v[chart.base+(chart.nu+1)*(chart.nv+1)-1].p.xyz)*.5f;
    V q=simd_abs(p-V{-750,0,-2610});
    if(q.x>13200||q.y>11320||p.z<-13100||p.z>1970)return 0;
    if(q.x<1132&&p.y>-2997&&p.y<2634&&q.z<720)return .68f;
    if(q.x<2310&&p.y>-3224&&p.y<-211&&p.z>-2991)return .979f;
    if(material==LEAF)return 1.89f;
    if(q.x<4421&&p.y<-8590&&p.z>-8350)return 1.13f;
    if(q.x>7629||q.y>8050||q.z>4287)return 6.426f;
    return 2.94f;
}
inline void buildStreet(Mesh& g){
    size_t first=g.v.size();
    Street(g).build();
    for(size_t i=first;i<g.v.size();i++)g.v[i].p.w+=128;
}
} // namespace jf::curtain
