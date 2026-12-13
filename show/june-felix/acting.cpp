// Record the final body, hands and expression after staging, contact work,
// speech and the inertial passes. The portable rig reads this intermediate
// stream. The original motion cache and film don't depend on the export.
#include "direction.hpp"
#include "portrait.hpp"
#include <filesystem>

using namespace jf;
namespace fs=std::filesystem;
namespace {
constexpr int fields=420;
void put(std::ostream& f,const Pose& p,Role who){
    // The geometry portion shares the 388-float fitting.mts convention.
    float row[fields],*q=row;
    for(auto& b:p.bone)for(auto v:{b.o,b.x,b.y,b.z}){
        *q++=v.x;*q++=v.y;*q++=v.z;
    }
    for(auto& digits:p.finger)for(auto& digit:digits)for(auto v:digit){
        *q++=v.x;*q++=v.y;*q++=v.z;*q++=v.w;
    }
    auto& e=p.e;
    for(float v:{e.jaw,e.close,e.press,e.pucker,e.funnel,e.tuck,e.stretch,e.lift,e.lower,e.side,
                 e.tongue,e.th,e.smile,e.wry,e.frown,e.pout,e.cheek,e.blink,e.squint,e.wide,e.droop,
                 e.inner,e.outer,e.knit,e.arch,e.gazeX,e.gazeY})*q++=v;
    Head head(who,e,p.convergence);
    auto seam=head.lips(0);
    *q++=p.visible?1.f:0.f;
    *q++=p.convergence;
    *q++=p.pupil;
    *q++=seam.top;
    *q++=seam.low;
    if(q!=row+fields)throw std::runtime_error("Performance row width changed");
    for(auto v:row)if(!std::isfinite(v))throw std::runtime_error("Invalid pose");
    f.write(reinterpret_cast<const char*>(row),sizeof(row));
}
template<class Source>
void track(fs::path root,string id,Role who,int n,Source get){
    int start=n,end=-1,count=0;
    for(int i=0;i<n;i++)if(get(i).visible){
        start=std::min(start,i);end=i;count++;
    }
    if(!count)return;
    auto folder=root/castName[who];
    fs::create_directories(folder);
    auto dest=folder/(id+".jfa");
    std::ofstream f(dest,std::ios::binary);
    uint32_t header[]={uint32_t(who),30,uint32_t(n),uint32_t(fields),uint32_t(start),uint32_t(end)};
    f.write("JFA1",4);
    f.write(reinterpret_cast<const char*>(header),sizeof(header));
    // Keep time relative to the film. Hold the last real pose outside of
    // the entrance and exit, while retaining the actual visibility bit.
    Pose prev=get(start);
    for(int i=0;i<n;i++){
        auto& next=get(i);
        if(next.visible)prev=next;
        prev.visible=next.visible;
        put(f,prev,who);
    }
    f.close();
    if(!f)throw std::runtime_error("Cannot write "+dest.string());
    printf("%s,%s,%d,%d,%d,%d\n",castName[who],id.c_str(),n,count,start,end);
}
void capture(int argc,char** argv){
    if(argc<2)throw std::runtime_error("acting FOLDER [ID ...]");
    fs::path root=argv[1];
    puts("performer,clip,frames,visible,first,last");
    for(auto r:{JUNE,FELIX,OKAFOR,ADA}){
        studio::Study actor(r);
        vector<Pose> action;
        for(int i=0;i<studio::frames;i++)action.push_back(actor.act(i));
        track(root,"study",r,studio::frames,[&](int i)->const Pose&{return action[i];});
    }
    for(int k=2;k<argc;k++){
        string id=argv[k];
        Take take(id);
        rehearse(take);
        if(take.fps!=30)throw std::runtime_error("Expected a 30 fps take");
        for(auto r:{JUNE,FELIX,OKAFOR,ADA})
            track(root,id,r,int(take.frames.size()),[&](int i)->const Pose&{return take.frames[i].actor[r];});
    }
}
}
int main(int argc,char** argv){
    try{capture(argc,argv);}
    catch(const std::exception& e){fprintf(stderr,"acting: %s\n",e.what());return 1;}
}
