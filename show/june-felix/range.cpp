// How much of the face and body each performer uses. One row per take and actor:
// mean and spread of the acting channels, and how far the head, chest and hands travel.
#include "sequence.hpp"
#include <iostream>
using namespace jf;
struct Stat {double n=0,m=0,s=0;void add(double x){n++;double d=x-m;m+=d/n;s+=d*(x-m);}double sd()const{return n>1?sqrt(s/n):0;}};
int main(int argc,const char** argv){
    const std::pair<const char*,float Expression::*> ch[]={{"inner",&Expression::inner},{"outer",&Expression::outer},{"knit",&Expression::knit},
        {"arch",&Expression::arch},{"smile",&Expression::smile},{"frown",&Expression::frown},{"cheek",&Expression::cheek},{"squint",&Expression::squint},
        {"wide",&Expression::wide},{"droop",&Expression::droop},{"wry",&Expression::wry},{"press",&Expression::press}};
    std::cout<<"take,actor,frames";
    for(auto& c:ch)std::cout<<","<<c.first<<","<<c.first<<"_sd";
    std::cout<<",yaw_sd,pitch_sd,roll_sd,chest_mm_s,head_mm_s,wrist_mm_s\n";
    for(int i=1;i<argc;i++){
        Take take(argv[i]);Book::prepare(take);
        for(int r=0;r<2;r++){
            Stat st[12],yaw,pitch,roll,chest,head,wrist;
            const Pose* last=nullptr;
            for(auto& a:take.frames){
                auto& p=a.actor[r];
                if(!p.visible){last=nullptr;continue;}
                for(int k=0;k<12;k++)st[k].add(p.e.*(ch[k].second));
                auto& h=p.bone[HEAD];auto& c=p.bone[HIPS];
                V z{dot(h.z,c.x),h.z.y,dot(h.z,c.z)};
                yaw.add(atan2f(z.x,z.z)*57.3);pitch.add(asinf(std::clamp(z.y,-1.f,1.f))*57.3);roll.add(asinf(std::clamp(h.x.y,-1.f,1.f))*57.3);
                if(last){chest.add(len(p.bone[CHEST].o-last->bone[CHEST].o)*30);head.add(len(h.o-last->bone[HEAD].o)*30);
                    wrist.add(.5*(len(p.bone[WRIST_L].o-last->bone[WRIST_L].o)+len(p.bone[WRIST_R].o-last->bone[WRIST_R].o))*30);}
                last=&p;
            }
            if(!yaw.n)continue;
            printf("%s,%s,%.0f",argv[i],r?"FELIX":"JUNE",yaw.n);
            for(auto& s:st)printf(",%.2f,%.2f",s.m,s.sd());
            printf(",%.1f,%.1f,%.1f,%.0f,%.0f,%.0f\n",yaw.sd(),pitch.sd(),roll.sd(),chest.m,head.m,wrist.m);
        }
    }
}
