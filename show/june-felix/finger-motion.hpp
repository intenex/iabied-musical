#pragma once
#include "gesture.hpp"

namespace jf {
// Accumulate articulation in the moving palm. Interpolating the world
// points collapses the knuckles when the palm rolls. Interpolating even
// local endpoints shortens bent fingers as the hand opens. Carry a base,
// one heading, two joint rotations and three independent lengths instead.
struct HandShape {
    struct Digit {
        V base{},first{},hinge{},tip{},length{};
    } digit[5];
    float mass=0;
    static V turn(V a,V b){
        V axis=cross(a,b);
        return unit(axis,X)*atan2f(len(axis),dot(a,b));
    }
    void read(const Q (&points)[5][4],const Frame& palm){
        mass=1;
        for(int i=0;i<5;i++){
            auto& d=digit[i];
            auto& p=points[i];
            auto here=[&](int j){return palm.local(p[j].xyz);};
            d.base=here(0);
            V a=here(1)-d.base,b=here(2)-here(1),c=here(3)-here(2);
            d.length={len(a),len(b),len(c)};
            d.first=unit(a);
            d.hinge=turn(a,b);d.tip=turn(b,c);
        }
    }
    void add(const HandShape& key,float weight){
        mass+=key.mass*weight;
        for(int i=0;i<5;i++){
            auto& a=digit[i];
            auto& b=key.digit[i];
            a.base+=weight*b.base;a.length+=weight*b.length;
            a.first+=weight*b.first;
            a.hinge+=weight*b.hinge;a.tip+=weight*b.tip;
        }
    }
    void write(Q (&points)[5][4],const Frame& palm,float amount=1)const{
        for(int i=0;i<5;i++){
            auto& d=digit[i];
            V v=unit(d.first),p=d.base/mass;
            for(int j=0;j<4;j++){
                if(j>=2){
                    V angle=j==2?d.hinge:d.tip;
                    v=rot(v,unit(angle,X),len(angle)/mass);
                }
                if(j)p+=v*(d.length[j-1]/mass);
                auto& q=points[i][j];
                q.xyz=amount>=1?palm.at(p):mix(q.xyz,palm.at(p),amount);
            }
        }
    }
    // Join two single keys along each finger's arc. The index can
    // uncurl later than the rest without changing its segment lengths.
    static HandShape between(const HandShape& a,const HandShape& b,float t,float index){
        HandShape shape;
        shape.mass=1;
        for(int i=0;i<5;i++){
            float u=i?t:index;
            auto& l=a.digit[i];auto& r=b.digit[i];
            V sweep=turn(l.first,r.first);
            V first=rot(l.first,unit(sweep,X),len(sweep)*u);
            shape.digit[i]={mix(l.base,r.base,u),first,mix(l.hinge,r.hinge,u),
                            mix(l.tip,r.tip,u),mix(l.length,r.length,u)};
        }
        return shape;
    }
    void ease(const HandShape& average,float amount,Q (&points)[5][4],const Frame& palm)const{
        if(amount<=0){write(points,palm);return;}
        HandShape sum;
        sum.add(*this,1-amount);
        sum.add(average,amount/average.mass);
        sum.write(points,palm);
    }
};
// Keep the same world-space trajectory as a carried prop on small
// excursions. Hand over to the articulated arc as foreshortening sets in.
struct HandArc {
    Q joint[5][4]{};
    HandShape shape;
    void add(const Q (&points)[5][4],const HandShape& key,float weight){
        shape.add(key,weight);
        for(int i=0;i<5;i++)for(int j=0;j<4;j++)joint[i][j]+=weight*points[i][j];
    }
    void finish(Pose& p,int side)const{
        auto& points=p.finger[side];
        float loss=0;
        for(int i=0;i<5;i++)for(int j=0;j<4;j++){
            points[i][j]=joint[i][j]/shape.mass;
            if(!j)continue;
            float reach=len(joint[i][j].xyz-joint[i][j-1].xyz);
            loss=fmaxf(loss,1-reach/fmaxf(.01f,shape.digit[i].length[j-1]));
        }
        if(loss>.008f)shape.write(points,p.bone[side?WRIST_R:WRIST_L],ss(.008f,.046f,loss));
    }
};
} // namespace jf
