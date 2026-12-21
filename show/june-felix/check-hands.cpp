// Measure the final bones in every visible hand, including the passages
// into and out of grips. The limits are for these two rigs and the 30 Hz
// performances. Contact against the actual skin is checked separately.
#include "sequence.hpp"
#include "curtain/call.hpp"
#include <filesystem>
using namespace jf;

namespace {
struct Mark {
    Role who;
    int side,frame,digit=-1;
};
struct Peak {
    const char* name;
    float limit;
    float value=-1e5f;
    Mark where{};
    void record(float v,Mark m){
        if(!std::isfinite(v))throw std::runtime_error("Non-finite "+string(name));
        if(v>value){value=v;where=m;}
    }
    bool check(const string& id)const{
        if(value==-1e5f)return true;
        const char* hand=where.who==JUNE?(where.side?"June R":"June L"):(where.side?"Felix R":"Felix L");
        const char* names[]={"hand","index","middle","ring","little","thumb"};
        auto digit=names[1+where.digit];
        printf("%s,%s,%s,%d,%s,%.4f,%.4f\n",id.c_str(),hand,digit,where.frame,name,value,limit);
        if(value<=limit)return true;
        fprintf(stderr,"%s %s %s at %d, %s %.3f > %.3f\n",id.c_str(),hand,digit,where.frame,name,value,limit);
        return false;
    }
};
float degrees(V a,V b){return acosf(std::clamp(dot(a,b),-1.f,1.f))/deg;}
float angle(float n){return asinf(std::clamp(n,-1.f,1.f))/deg;}

// Measure from just before the first hinge. Closer to the knuckles
// the two digits share a single continuous skin. Include the closest
// point between tapered phalanges, even when both endpoints are clear.
float pressure(Q a,Q b,Q c,Q d){
    V x=b.xyz-a.xyz,y=d.xyz-c.xyz,w=a.xyz-c.xyz;
    float A=dot(x,x),B=dot(x,y),C=dot(y,y),D=dot(x,w),E=dot(y,w);
    float u=sat((B*E-C*D)/fmaxf(.001f,A*C-B*B));
    float v=0;
    for(int i=0;i<2;i++){
        v=sat((B*u+E)/C);
        u=sat((B*v-D)/A);
    }
    return mix(a.w,b.w,u)+mix(c.w,d.w,v)-len(w+x*u-y*v);
}

struct Survey {
    Peak pip{"proximal bend deg",102},dip{"distal bend deg",68};
    Peak extension{"proximal extension deg",13},tipBack{"distal extension deg",15};
    Peak hinge{"distal twist deg",12},reverse{"opposite curl deg",13};
    Peak hook{"excess tip curl deg",25},splay{"side bend deg",15},tipSide{"tip side bend deg",24};
    Peak thumb{"thumb base bend deg",63},opposition{"thumb tip bend deg",70};
    Peak stretch{"length change percent",19},squeeze{"pad compression mm",1.5f};
    Peak bend{"wrist bend deg",60},radial{"radial deviation deg",35},ulnar{"ulnar deviation deg",40};
    Peak flex{"wrist flexion deg",56},extend{"wrist extension deg",57};
    Peak roll{"palm turn deg per frame",12.1f},step{"finger arc mm per frame",21};
    Peak jerk{"elbow third difference mm",14},swing{"elbow travel mm per frame",75};
    int hands=0;

    void sample(const Take& take,Mark m){
        int side=m.side,i=m.frame;
        auto pose=[&](int f)->const Pose&{return take.frames[f].actor[m.who];};
        auto& p=pose(i);
        if(!p.visible)return;
        hands++;
        auto palm=Hand::plane(p,side);
        auto& wrist=p.bone[side?WRIST_R:WRIST_L];
        auto elbow=[&](int f){return pose(f).bone[side?ELBOW_R:ELBOW_L].o;};
        V fore=unit(wrist.o-elbow(i));
        bend.record(degrees(fore,palm.z),m);
        float sideways=angle(dot(fore,palm.x))*(side?-1:1),pitch=angle(dot(fore,palm.y));
        radial.record(sideways,m);ulnar.record(-sideways,m);
        flex.record(pitch,m);extend.record(-pitch,m);
        bool moving=i>0&&pose(i-1).visible;
        if(moving){
            Frame prev=Hand::plane(pose(i-1),side);
            float trace=dot(prev.x,palm.x)+dot(prev.y,palm.y)+dot(prev.z,palm.z);
            roll.record(acosf(std::clamp(.5f*(trace-1),-1.f,1.f))/deg,m);
            swing.record(len(elbow(i)-elbow(i-1)),m);
            if(i>=3&&pose(i-2).visible&&pose(i-3).visible)
                jerk.record(len(elbow(i)-elbow(i-3)-3*(elbow(i-1)-elbow(i-2))),m);
        }
        auto& hand=p.finger[side];
        V right=unit(hand[0][0].xyz-hand[3][0].xyz);
        if(dot(right,wrist.x)<0)right=-right;
        Q points[5][4];
        float size=hand[1][0].w/8.61f;
        constexpr float lengths[][3]={{31,20,16},{33,22,17},{31,20,16},{25,16,14},{27,25,21}};
        for(int d=0;d<5;d++){
            m.digit=d;
            auto& finger=hand[d];
            V axes[3];
            for(int k=0;k<4;k++){
                Q pt=finger[k];
                points[d][k]=k?pt:pt+(finger[1]-pt)*.72f;
                if(moving){
                    auto& previous=pose(i-1);
                    auto& last=previous.bone[side?WRIST_R:WRIST_L];
                    step.record(len(wrist.local(pt.xyz)-last.local(previous.finger[side][d][k].xyz)),m);
                }
                if(k==3)continue;
                V delta=finger[k+1].xyz-pt.xyz;
                stretch.record(100*fabsf(len(delta)/(size*lengths[d][k])-1),m);
                axes[k]=unit(delta);
            }
            for(int a=0;a<d;a++)for(int u=0;u<3;u++)for(int v=0;v<3;v++)
                squeeze.record(pressure(points[a][u],points[a][u+1],points[d][v],points[d][v+1]),m);
            V a=axes[0],b=axes[1],c=axes[2];
            float first=degrees(a,b),last=degrees(b,c);
            if(d==4){
                thumb.record(first,m);opposition.record(last,m);
                continue;
            }
            pip.record(first,m);dip.record(last,m);
            V h=cross(a,b),t=cross(b,c);
            extension.record(-atan2f(dot(h,right),dot(a,b))/deg,m);
            tipBack.record(-atan2f(dot(t,right),dot(b,c))/deg,m);
            // On a straight finger a degree of splay can rotate the
            // cross product almost arbitrarily. Use the knuckle line
            // as a second reference, even on the fully open palm.
            V across=unit(cross(a,cross(a,right)));
            splay.record(fabsf(angle(dot(b,across))),m);
            tipSide.record(fabsf(angle(dot(c,across))),m);
            hinge.record(fabsf(angle(dot(unit(h),c)))*sat(first/25),m);
            reverse.record(fminf(first,last)*.5f*(1-dot(unit(h),unit(t))),m);
            hook.record(last-.68f*first,m);
        }
    }
    bool check(const string& id)const{
        bool ok=hands>0;
        for(auto& p:{pip,dip,extension,tipBack,hinge,reverse,hook,splay,tipSide,thumb,opposition,
                     stretch,squeeze,bend,radial,ulnar,flex,extend,roll,step,jerk,swing})ok&=p.check(id);
        return ok;
    }
};
}
int main(int argc,char** argv){
    try{
        vector<string> ids(argv+1,argv+argc);
        if(ids.empty()){
            namespace fs=std::filesystem;
            for(auto& f:fs::directory_iterator(fs::path(Take::prefix("")).parent_path())){
                string stem=f.path().stem().string();
                if(stem.starts_with("book-")&&f.path().extension()==".pose"&&f.is_regular_file())
                    ids.push_back(stem.substr(5));
            }
            if(ids.empty())throw std::runtime_error("Run motion.mts first");
            std::sort(ids.begin(),ids.end());
            ids.push_back("20");
        }
        puts("scene,hand,digit,frame,measurement,peak,limit");
        int total=0;
        bool ok=true;
        for(auto& id:ids){
            Take take(id);
            if(id=="20")curtain::Call::prepare(take);
            else rehearse(take);
            Survey survey;
            for(int i=0;i<int(take.frames.size());i++)for(auto role:{JUNE,FELIX})for(int side:{0,1})
                survey.sample(take,{role,side,i});
            ok&=survey.check(id);
            total+=survey.hands;
        }
        fprintf(stderr,"%d visible hand poses in %zu takes\n",total,ids.size());
        return ok?0:1;
    }catch(const std::exception& e){
        fprintf(stderr,"check-hands: %s\n",e.what());return 1;
    }
}
