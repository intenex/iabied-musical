// Record the final body, hands and expression after staging, contact work,
// speech and the inertial passes. The portable rig reads this intermediate
// stream. The original motion cache and film don't depend on the export.
#include "direction.hpp"
#include "portrait.hpp"
#include "library/record.hpp"

using namespace jf;
namespace fs=std::filesystem;
namespace {
using portable::track;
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
