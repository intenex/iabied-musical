// Final dressed surfaces in the kitchen, including off-camera hands.
// Measure against the set dimensions rather than the posing guides.
#include "sequence.hpp"
#include <filesystem>
using namespace jf;

namespace {
float wood(V p){
    float h=p.y-592;
    if(h< -4||h>42||fabsf(p.x)>554||fabsf(p.z)>394)return 4;
    const auto& profile=Apartment::block;
    int i=3;
    while(i<11&&h>profile[i].y)++i;
    auto a=profile[i-1],b=profile[i];
    float scale=mix(a.x,b.x,ramp(a.y,b.y,h))/550;
    float x=fabsf(p.x)-489*scale,z=fabsf(p.z)-329*scale;
    float edge=hypotf(fmaxf(x,0),fmaxf(z,0))+fminf(fmaxf(x,z),0)-61*scale;
    return std::max({edge,-h,h-38});
}
struct Minimum {
    float gap=4;
    int at=-1;
    void measure(float d,int i){
        if(!std::isfinite(d))throw std::runtime_error("Invalid table distance");
        if(d<gap){gap=d;at=i;}
    }
};
struct Laptop {
    int scrolls=0,run=0;
    string keys;
    bool down=false,gliding=false;
    float start=0,maxGap=0;
    Minimum onKey,onPad;
    void sample(int i,const Action& a,const Mesh& mesh,const Hand& hand){
        const auto& deck=a.prop[LAPTOP].model;
        V pads[5];
        for(int k=0;k<5;k++){
            Q f=hand.digits[k][3];
            pads[k]=deck.local(f.xyz)-Y*f.w;
        }
        auto distance=[&](V middle,V extent,float radius){
            float gap=100;
            for(size_t j=hand.digitBase[0];j<hand.digitBase[1];j++){
                V v=simd_abs(deck.local(mesh.v[j].p.xyz)-middle)-extent+radius;
                float d=len(simd_max(v,V{}))+fminf(simd_reduce_max(v),0)-radius;
                gap=fminf(gap,d);
            }
            return gap;
        };
        bool contact=false;
        if(std::any_of(pads,pads+5,[](V p){return keyDepth(p.y)>0;}))
        keyboard([&](int,float x,float z,float w,float h,const char* name){
            float travel=keyTravel(pads,x,z,w,h);
            if(travel<=0)return;
            float d=distance(V{x,15.61f-travel-1.45f,z},V{w*.5f,1.45f,h*.5f},1.17f);
            onKey.measure(d,i);
            maxGap=fmaxf(d,maxGap);
            if(travel<.63f)return;
            if(!down||contact)keys+=name;
            contact=true;
        });
        down=contact;
        float d=distance(V{0,12.9f,74},V{56.45f,.33f,29.435f},.29f);
        onPad.measure(d,i);
        if(d>.12f){run=0;gliding=false;return;}
        if(run++==0)start=pads[0].z;
        // A stroke must have length, duration and a lift before
        // the following stroke. A stationary hand does not count.
        if(!gliding&&run>=5&&start-pads[0].z>2){++scrolls;gliding=true;}
    }
    bool check(const string& id)const{
        if(onKey.gap<-.05f||onPad.gap<-.05f||maxGap>.12f)return false;
        auto book=id.substr(0,2);
        bool typing=book=="03"||book=="04"||book=="05"||book=="11";
        if(typing?keys!="VB":!keys.empty())return false;
        if((id=="02"||id=="04"||id=="07"||id=="08"||id=="09"||id=="09b"||
            id=="10"||id=="11"||id=="12"||id=="13"||id=="14"||id=="15"||
            id=="16"||id=="19")&&scrolls<2)return false;
        return true;
    }
};

bool examine(const string& id){
    Take take(id);
    rehearse(take);
    Mesh mesh;
    Laptop laptop;
    Minimum cloth,skin;
    unsigned arms=0;
    for(int i=0;i<int(take.frames.size());i++){
        auto& frame=take.at(i);
        for(Role r:{JUNE,FELIX})for(int side:{0,1}){
            const auto& p=frame.actor[r];
            if(!p.visible)continue;
            auto b=p.bone+(side?UPPER_R:UPPER_L);
            V a=b[0].o,e=b[1].o,w=b[2].o;
            // Exclude only entire arm bounds farther than the reach
            // of an open hand plus sleeve thickness.
            V low=simd_min(a,simd_min(e,w)),high=simd_max(a,simd_max(e,w));
            if(low.y>896||high.y<327||low.x>810||high.x< -810||low.z>657||high.z< -657)continue;
            ++arms;
            mesh.reset();
            Costume shirt(mesh,r,p);
            shirt.limb(a,e,w,side?-1:1,true);
            for(auto& v:mesh.v)cloth.measure(wood(v.p.xyz),i);
            mesh.reset();
            Hand hand(mesh,p,shirt.face,shirt.w,side);
            hand.build(&shirt.fit);
            for(auto& v:mesh.v)skin.measure(wood(v.p.xyz),i);
            if(r==JUNE&&!side&&frame.prop[LAPTOP].visible&&frame.screen>0)
                laptop.sample(i,frame,mesh,hand);
        }
    }
    printf("%s,%u,%.4f,%d,%.4f,%d,%s,%.4f,%.4f,%d,%.4f\n",id.c_str(),arms,cloth.gap,cloth.at,
           skin.gap,skin.at,laptop.keys.c_str(),laptop.onKey.gap,laptop.maxGap,laptop.scrolls,laptop.onPad.gap);
    fflush(stdout);
    if(cloth.gap>=0&&skin.gap>=0&&laptop.check(id))return true;
    fprintf(stderr,"%s  sleeve %.3f at %d, hand %.3f at %d, keys '%s' (%.3f..%.3f), %d strokes (%.3f)\n",
            id.c_str(),cloth.gap,cloth.at,skin.gap,skin.at,laptop.keys.c_str(),laptop.onKey.gap,laptop.maxGap,
            laptop.scrolls,laptop.onPad.gap);
    return false;
}
}
int main(int argc,char** argv){
    try{
        vector<string> ids(argv+1,argv+argc);
        if(ids.empty()){
            namespace fs=std::filesystem;
            for(const auto& file:fs::directory_iterator(fs::path(Take::prefix("")).parent_path())){
                auto stem=file.path().stem().string();
                if(file.is_regular_file()&&stem.starts_with("book-")&&file.path().extension()==".pose")
                    ids.push_back(stem.substr(5));
            }
            if(ids.empty())throw std::runtime_error("No baked book poses found");
            std::sort(ids.begin(),ids.end());
        }
        puts("id,arms,cloth,clothFrame,skin,skinFrame,keystrokes,keyGap,maxGap,scrolls,padGap");
        bool ok=true;
        for(auto& id:ids)ok&=examine(id);
        return ok?0:1;
    }catch(const std::exception& e){
        fprintf(stderr,"check-table: %s\n",e.what());return 1;
    }
}
