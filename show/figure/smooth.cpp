// clang++ -std=c++20 -O3 -Wno-unused show/figure/smooth.cpp -o out/figure/smooth
// Plays June and Felix films without drawing them and lists where someone moves in a way no body does: a joint that jumps, a hand or a head that snaps round.
//   smooth FILM ...    one line per burst: who, joint, how hard (1 = the most a brisk gesture needs), when. LIMIT=1.35
#include "../june-felix/sequence.hpp"
#include "touching.hpp"
#include <cstdio>
using namespace jf;using namespace jf::figure;
int main(int argc,char** argv){
    setenv("FIGURE","1",1);const float limit=getenv("LIMIT")?atof(getenv("LIMIT")):1.35f;
    const int joint[]={HIPS,CHEST,HEAD,ELBOW_L,ELBOW_R,WRIST_L,WRIST_R,KNEE_L,KNEE_R,FOOT_L,FOOT_R};
    const char* name[]={"hips","chest","head","l elbow","r elbow","l wrist","r wrist","l knee","r knee","l foot","r foot","l hand turns","r hand turns","head turns","l fingers","r fingers"};
    const float most[]={11,12,16,26,26,42,42,34,34,46,46,.42f,.42f,.13f,30,30}; // millimetres, or radians, per frame per frame
    for(int a=1;a<argc;a++){
        string id=argv[a];Take take(id);Book::prepare(take);
        for(int j=0;j<4;j++){
            struct Burst {int last=-9,at=0,start=0;float worst=0;} burst[16];
            auto close=[&](int k){auto& b=burst[k];if(b.last>=0&&b.worst>limit)printf("%-20s %7.2f  %-6s#%d %-13s %4.1f  %d frames\n",id.c_str(),b.at/30.,people[j],j,name[k],b.worst,b.last-b.start+1);b=Burst{};};
            auto& body=Look::everyday(Role(j)).body;auto pose=[&](int i){return body.fit(take.at(i).actor[j]);};
            for(int i=2;i<int(take.frames.size());i++){
                if(!take.at(i).actor[j].visible||!take.at(i-1).actor[j].visible||!take.at(i-2).actor[j].visible)continue;
                Pose x=pose(i-2),y=pose(i-1),z=pose(i);
                if(len(z.bone[HIPS].o-y.bone[HIPS].o)>140||len(x.bone[HIPS].o-y.bone[HIPS].o)>140)continue; // a cut
                if(auto* q=getenv("TRACE"))if(atoi(q)==j&&i>=atoi(getenv("FROM"))&&i<atoi(getenv("TO"))){ // TRACE=who SIDE=0|1 FROM=frame TO=frame
                    int u=getenv("SIDE")&&atoi(getenv("SIDE"))?UPPER_R:UPPER_L;printf("%5d %7.2f ",i,i/30.);for(int k=0;k<3;k++){V v=z.bone[HIPS].local(z.bone[u+k].o);printf("  %6.0f %6.0f %6.0f",v.x,v.y,v.z);}V a=unit(z.bone[u+1].o-z.bone[u].o),b=unit(z.bone[u+2].o-z.bone[u+1].o);printf("  bend %4.0f\n",acosf(std::clamp(dot(a,b),-1.f,1.f))*57.3f);}
                auto check=[&](int k,float d){float w=d/most[k];auto& b=burst[k];if(w<1)return;if(i-b.last>4)close(k);if(b.last<0)b.start=i;b.last=i;if(w>b.worst){b.worst=w;b.at=i-1;}};
                for(int k=0;k<11;k++)check(k,len(z.bone[joint[k]].o-2*y.bone[joint[k]].o+x.bone[joint[k]].o));
                auto turned=[&](int b){return std::max(len(z.bone[b].z-2*y.bone[b].z+x.bone[b].z),len(z.bone[b].y-2*y.bone[b].y+x.bone[b].y));};
                check(11,turned(WRIST_L));check(12,turned(WRIST_R));check(13,turned(HEAD));
                for(int s=0;s<2;s++){int w=s?WRIST_R:WRIST_L;float d=0;for(int f=0;f<5;f++){auto at=[&](const Pose& p){return p.bone[w].local(p.finger[s][f][3].xyz);};d=std::max(d,len(at(z)-2*at(y)+at(x)));}check(14+s,d);}
            }
            for(int k=0;k<16;k++)close(k);
        }
        fflush(stdout);
    }
}
