// xcrun -sdk macosx clang++ -x objective-c++ -fobjc-arc -DJF_STAGE=1 -Ishow/june-felix -std=c++20 -O3 -Wno-unused -framework Metal -framework Foundation -framework CoreGraphics -framework CoreText show/numbers/smooth.cpp -o out/numbers/smooth
// Plays a staged song without drawing it and lists where a performer moves in a way no body does: a joint that jumps, or a hand that snaps round.
//   smooth SHOW [FROM TO] [LIMIT]    one line per burst: who, joint, how hard (1 = the most a brisk gesture needs), when
#include "../june-felix/render.hpp"
#include "../june-felix/wardrobe.hpp"
#include "shows.hpp"
#include <cstdio>
using namespace jf;using namespace jf::numbers;
int main(int argc,char** argv){
    auto show=open(argv[1]);float from=argc>3?atof(argv[2]):0,to=argc>3?atof(argv[3]):show->duration(),limit=argc>4?atof(argv[4]):1.35f;
    struct Past {int frame=-9,shot=-1;Pose p;};
    struct Burst {int last=-9,at=0,start=0;float worst=0;};
    std::map<const Part*,std::pair<Past,Past>> seen;std::map<std::pair<const Part*,int>,Burst> bursts;std::map<const Part*,int> number;
    const int joint[]={HIPS,CHEST,HEAD,ELBOW_L,ELBOW_R,WRIST_L,WRIST_R,KNEE_L,KNEE_R,FOOT_L,FOOT_R};
    const char* name[]={"hips","chest","head","l elbow","r elbow","l wrist","r wrist","l knee","r knee","l foot","r foot","l hand turns","r hand turns","head turns"};
    const float most[]={11,12,16,26,26,42,42,34,34,46,46,.42f,.42f,.13f}; // millimetres, or radians, per frame per frame
    int frame=0,shot=0,count=0;
    auto close=[&](const Part* who,int j,Burst& b){if(b.last>=0&&b.worst>limit){printf("%7.2f  %-6s#%d %-13s %4.1f  %d frames\n",b.at/30.,figure::people[who->role],number[who],name[j],b.worst,b.last-b.start+1);count++;}b=Burst{};};
    watching=[&](const Part& part,const Pose& p,float){
        if(!number.count(&part))number[&part]=int(number.size());
        auto& [a,b]=seen[&part]; // two frames back, one frame back
        if(b.frame==frame)return;
        if(auto* q=getenv("TRACE"))if(number[&part]==atoi(q)){ // TRACE=number: every frame of one performer, with the cues that start near it
            V h=p.bone[HIPS].o,l=p.bone[WRIST_L].o,r=p.bone[WRIST_R].o,n=p.bone[HEAD].z;printf("%7.3f shot %d hips %5.0f %5.0f %5.0f  l %5.0f %5.0f %5.0f  r %5.0f %5.0f %5.0f  head %5.2f %5.2f ",frame/30.,shot,h.x,h.y,h.z,l.x,l.y,l.z,r.x,r.y,r.z,n.x,n.y);
            for(auto& c:part.cues)if(c.t<=frame/30.f&&c.t>(frame-1)/30.f)printf(" cue %.3f%s over %.2f parts %d",c.t,c.cut?" cut":"",c.dur,c.parts);
            for(float c:part.cuts)if(c<=frame/30.f&&c>(frame-1)/30.f)printf(" placed %.3f",c);
            puts("");
        }
        if(a.frame==frame-2&&b.frame==frame-1&&a.shot==shot&&b.shot==shot){
            auto check=[&](int j,float d){float w=d/most[j];auto& r=bursts[{&part,j}];if(w<1)return;if(frame-r.last>4)close(&part,j,r);if(r.start==0)r.start=frame;r.last=frame;if(w>r.worst){r.worst=w;r.at=frame-1;}};
            for(int j=0;j<11;j++)check(j,len(p.bone[joint[j]].o-2*b.p.bone[joint[j]].o+a.p.bone[joint[j]].o));
            auto turned=[&](int j){const Frame &x=a.p.bone[j],&y=b.p.bone[j],&z=p.bone[j];return std::max(len(z.z-2*y.z+x.z),len(z.y-2*y.y+x.y));};
            check(11,turned(WRIST_L));check(12,turned(WRIST_R));check(13,turned(HEAD));
        }
        a=b;b={frame,shot,p};
    };
    Mesh g;
    for(frame=int(from*30);frame<int(to*30);frame++){shot=show->shot(frame/30.f);for(int k=0;k<show->cast();k++){g.reset();show->build(g,k,frame/30.f);}}
    if(getenv("WALKS"))for(auto& [part,n]:number)for(size_t i=1;i<part->marks.size();i++){ // WALKS=1: every walk, how far and how fast
        auto &a=part->marks[i-1],&b=part->marks[i];float d=len(b.at-a.at);if(b.t-a.t>.01f&&d>60&&d<5000)printf("walk %-6s#%d %7.2f-%7.2f %5.0f mm %5.0f mm/s\n",figure::people[part->role],n,a.t,b.t,d,d/(b.t-a.t)/(1-std::min(.45f,.45f/(b.t-a.t))));}
    for(auto& [k,b]:bursts)close(k.first,k.second,b);
    printf("%s: %d\n",argv[1],count);
}
