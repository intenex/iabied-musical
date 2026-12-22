#pragma once
// Which frames show words. A film in another language differs from the English one only where a sign is in the picture, so
// plates.sh renders those frames again and shares the rest. The sheets of painted scenery are painted once in every language;
// where they differ is lettering, and a frame shows it if a surface cut from there is in front of the lens, hidden or not.
#include "flats.hpp"

namespace jf::numbers {
struct Lettering {
    static constexpr int PAGE=PrintShop::w,TILE=16,N=PAGE/TILE;
    vector<vector<uint8_t>> pages; // one byte a tile
    Lettering(){
        auto& s=scenery();
        NSString* mine=Brush::language();
        for(int i=0;i<s.count;i++){
            vector<uint8_t> tiles(N*N);
            Brush::language()=@"en";PrintShop en;s.paint(en,i);
            for(NSString* l in @[@"ja",@"zh-Hans"]){
                Brush::language()=l;PrintShop other;s.paint(other,i);
                for(int y=0;y<PAGE;y++)for(int x=0;x<PAGE;x++){
                    const size_t k=(size_t(PAGE-1-y)*PAGE+x)*4;
                    if(memcmp(&en.data[k],&other.data[k],4))tiles[y/TILE*N+x/TILE]=1;
                }
            }
            // letters cut out of card change their outline too: all of the piece counts
            for(auto& [page,x,y,w,h]:sawn())if(page==i&&any(tiles,x,y,x+w,y+h))
                for(int b=y/TILE;b<=std::min(N-1,(y+h)/TILE);b++)for(int a=x/TILE;a<=std::min(N-1,(x+w)/TILE);a++)tiles[b*N+a]=1;
            pages.push_back(tiles);
        }
        Brush::language()=mine;
    }
    static bool any(const vector<uint8_t>& t,float x0,float y0,float x1,float y1){
        const int a0=std::clamp(int(floorf(x0/TILE)),0,N-1),a1=std::clamp(int(floorf(x1/TILE)),0,N-1),b0=std::clamp(int(floorf(y0/TILE)),0,N-1),b1=std::clamp(int(floorf(y1/TILE)),0,N-1);
        for(int b=b0;b<=b1;b++)for(int a=a0;a<=a1;a++)if(t[b*N+a])return true;
        return false;
    }
    // Generous at the edges: blur, glow and the shutter reach into the picture from outside it.
    bool seen(const Mesh& g,const Lens& l,float aspect)const{
        const Frame f=l.frame();const float D=len(l.eye-l.target),W=l.width*.5f,H=W/aspect;constexpr float ROOM=1.2f;
        for(size_t i=0;i+2<g.tri.size();i+=3){
            const Vertex* v[3]={&g.v[g.tri[i]],&g.v[g.tri[i+1]],&g.v[g.tri[i+2]]};
            const int kind=int(v[0]->p.w+.5f)%32;
            if(kind!=PRINT&&kind!=DISPLAY)continue;
            const int page=int(v[0]->uv.z+.5f);if(page<0||page>=int(pages.size()))continue;
            float u0=1e9f,u1=-1e9f,t0=1e9f,t1=-1e9f;
            for(auto* q:v){u0=std::min(u0,q->uv.x);u1=std::max(u1,q->uv.x);t0=std::min(t0,q->uv.y);t1=std::max(t1,q->uv.y);}
            if(!any(pages[page],u0*PAGE-4,t0*PAGE-4,u1*PAGE+4,t1*PAGE+4))continue;
            int left=0,right=0,below=0,above=0,behind=0;
            for(auto* q:v){
                const V d=V(q->p.xyz)-l.eye;const float z=-dot(d,f.z),x=dot(d,f.x)*D,y=dot(d,f.y)*D;
                if(z<=1){behind++;continue;}
                left+=x<-W*ROOM*z;right+=x>W*ROOM*z;below+=y<-H*ROOM*z;above+=y>H*ROOM*z;
            }
            if(behind==3||left==3||right==3||below==3||above==3)continue;
            return true;
        }
        return false;
    }
};
} // namespace jf::numbers
