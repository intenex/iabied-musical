// The first cut is a reverse angle on a printed sheet. Verify the
// material, the reader's side and the two contact pads independently.
// Positions are in millimetres. Slight compression of a pad is expected.
#include "direction.hpp"
#include "coverage.hpp"
#include "properties.hpp"
using namespace jf;

namespace {
void printSide(bool title){
    Mesh sheet;
    Props(sheet).document(Action{},title);
    size_t printed=0,reverse=0;
    for(const auto& v:sheet.v){
        V p=v.p.xyz;
        bool front=p.z>pageSurface(p.x,p.y,0);
        if(int(v.uv.z)!=(front?OFFER:title?TERMS:COVER))
            throw std::runtime_error("Wrong printing on offer");
        if(front){
            if(fabsf(p.x-(v.uv.x-.5f)*210)>.01f||fabsf(p.y-v.uv.y*297)>.01f)
                throw std::runtime_error("Turned or mirrored offer");
            printed++;
        }else reverse++;
    }
    if(!printed||printed!=reverse)throw std::runtime_error("Incomplete sheet");
}

void check(const string& id){
    Take take(id);
    rehearse(take);
    bool title=id=="00";
    int cuts=0,rows=0;
    float wrist=0,least=1e6f,maxGap=0;
    Mesh skin;
    Coverage wide(take,16.f/9),tall(take,9.f/16);
    for(const auto& a:take.frames){
        // End before the right thumb disengages. The later turn in 17
        // and face-down landing in 19 deliberately reverse the sheet.
        if(!title&&a.time>28.14f)break;
        const auto& p=a.actor[FELIX];
        auto page=a.prop[LETTER].model;
        if(!p.visible||!a.prop[LETTER].visible)throw std::runtime_error("Missing offer or reader");
        float reader=page.local(a.eyes(FELIX)).z;
        float landscape=page.local(wide.cover(a).eye).z;
        float portrait=page.local(tall.cover(a).eye).z;
        auto shot=wide.shot(a);
        if(!title&&shot.kind==INSERT&&shot.item==LETTER){
            if(!(landscape>0&&portrait>0))throw std::runtime_error("Insert behind paper");
            cuts++;
        }
        skin.reset();
        float scale=len(p.bone[UPPER_L].o-p.bone[UPPER_R].o)/334.f;
        Hand hand(skin,p,Head(FELIX,p.e),scale,1);
        hand.sweep();
        auto contact=[&](int j,float sign){
            size_t start=skin.v.size();
            hand.finger(j);
            float d=1e6f;
            for(size_t k=start;k<skin.v.size();k++){
                V q=page.local(skin.v[k].p.xyz);
                if(fabsf(q.x)>105||q.y<0||q.y>297)continue;
                float gap=sign*(q.z-pageSurface(q.x,q.y,a.curl))-.18f;
                if(!std::isfinite(gap))throw std::runtime_error("Invalid finger sample");
                d=std::min(d,gap);
            }
            return d;
        };
        float bend=acosf(std::clamp(dot(hand.fore,hand.palm.z),-1.f,1.f))/deg;
        float thumb=contact(4,1),middle=contact(1,-1);
        printf("%s,%d,%.3f,%.3f,%.3f,%.3f,%.4f,%.4f\n",
               id.c_str(),rows++,reader,landscape,portrait,bend,thumb,middle);
        if(!(reader>0&&bend<(title?35.f:60.f)&&fabsf(thumb)<.5f&&fabsf(middle)<.5f))
            throw std::runtime_error("Review right hand on offer in "+id);
        least=std::min(least,reader);
        wrist=std::max(wrist,bend);
        maxGap=std::max({maxGap,fabsf(thumb),fabsf(middle)});
    }
    if(!rows||(!title&&!cuts))throw std::runtime_error("Missing reading shot");
    fprintf(stderr,"%s  %d frames, nearest reader %.2f mm, peak bend %.2f degrees, pad error %.3f mm\n",
            id.c_str(),rows,least,wrist,maxGap);
}
}
int main(){
    try{
        puts("take,frame,reader,landscape,portrait,wrist,thumb,middle");
        printSide(true);printSide(false);
        check("00");check("01");
    }catch(const std::exception& e){
        fprintf(stderr,"check-offer: %s\n",e.what());
        return 1;
    }
}
