#pragma once
#include "wrist.hpp"

namespace jf {
// "We learned. We tested. We fixed it." Keep the first palm out
// through "learned". The other hand takes over, checks its rise on
// "tested" and opens fully on "fixed". Carry the original finger
// shapes along the stroke before the wrist and elbow follow-through.
inline void engineering(const Take& take,vector<Action>& frames){
    if(take.id!="13")return;
    for(int i=393;i<492;i++){
        Pose& f=frames.at(i).actor[FELIX];
        float wait=11.8f*bump(393,412,435,455,i);
        if(wait>0)sampleArm(f,take,FELIX,1,i-wait);
        // Finish the stroke at 482. Coast back to the original rate
        // by frame 492 without playing the release backwards.
        float rise=460+9.95f*ss(410,438,i)-2.57f*ss(438,451,i)+14.62f*ss(451,472,i);
        float coast=10*sq(ramp(472,492,i));
        sampleArm(f,take,FELIX,0,mix(float(i),rise+coast,ss(393,410,i)));
    }
}

// A hand path for the short intervals with neither a planted grip
// nor a free gesture. Keep the two arm lengths, animate the direction
// of the elbow and put the three wrist angles in the local arm frame.
struct Stroke {
    V wrist,guide,angles; // mm in the kitchen, degrees about roll, pitch, yaw
    template<size_t N>
    static Stroke sample(const Stroke (&keys)[N],float u){
        float at=sat(u)*(N-1);
        int i=std::min(int(N)-2,int(at));
        float t=at-i,v=1-t;
        auto point=[&](V Stroke::*channel){
            V p=keys[i].*channel,q=keys[i+1].*channel;
            V left=i?keys[i-1].*channel:2*p-q;
            V right=i+2<int(N)?keys[i+2].*channel:2*q-p;
            return p*(v*v*(1+2*t))+q*(t*t*(3-2*t))+.5f*t*v*(v*(q-left)-t*(right-p));
        };
        return {point(&Stroke::wrist),point(&Stroke::guide),point(&Stroke::angles)};
    }
    void pose(Pose& p,int side,float weight=1)const{
        if(!weight)return;
        float s=side?-1:1;
        V b=p.bone[side?UPPER_R:UPPER_L].o;
        V line=unit(wrist-b);
        V hint=guide-b;
        V e=(wrist+b)*.5f+unit(hint-line*dot(hint,line))*root(sq(198.22f)-.25f*dot(wrist-b,wrist-b));
        V f=unit(wrist-e),zero=unit(cross(f,e-b))*s;
        V back=rot(zero,f,angles.x*deg*s);
        V hinge=(cross(back,f)*angles.y+back*(s*angles.z))*deg;
        auto tilt=[&](V v){return rot(v,unit(hinge),len(hinge));};
        Gesture arm(p,side);
        Frame initial=Hand::plane(p,side);
        Frame final=shortTurn(initial,Frame::look(wrist,tilt(f),tilt(back)),weight);
        auto turn=[&](V v){return final.dir({dot(v,initial.x),dot(v,initial.y),dot(v,initial.z)});};
        auto h=arm.wrist;
        arm.move(Frame{final.o,turn(h.x),turn(h.y),turn(h.z)},0);
        arm.elbow.o=mix(arm.elbow.o,e,weight);
    }
};

inline void finishGesture(Take& t){
    // Keep the raised finger beside the mouth on a count. Move from
    // the shoulder in rib-cage space. Both angles must see the same
    // gesture, including the arc on either side of the syllable.
    auto beat=[&](Role r,int side,V shift,int start,int up,int down,int end){
        for(int i=start+1;i<end;i++){
            auto& p=t.frames.at(i).actor[r];
            Gesture hand(p,side);
            Frame w=hand.wrist;
            w.o+=p.bone[CHEST].dir(shift)*bump(start,up,down,end,i);
            hand.solve(w,1,hand.elbow.o-p.bone[side?UPPER_R:UPPER_L].o);
        }
    };
    if(t.id=="01"){
        beat(FELIX,0,V{23,0,4},1528,1544,1554,1570);
        beat(FELIX,0,V{24,-6,-15},2526,2538,2544,2558);
    }else if(t.id=="04~real-case"){
        // She carries the sweep under her chin through “the prize”.
        beat(JUNE,0,V{17,-57,8},351,373,388,410);
    }else if(t.id=="13"){
        beat(FELIX,0,V{27,1,-10},193,211,230,246);
        beat(FELIX,0,V{26,0,-10},1207,1221,1236,1254);
    }else if(t.id=="13~ai-checks-ai"){
        beat(FELIX,0,V{28,-5,-17},72,88,100,120);
    }else if(t.id=="16"){
        // Approach the eye from beside the cheek. Return to the lid
        // contact keys before the fingertip settles on the lash line.
        beat(FELIX,0,V{11,0,3},1337,1346,1348,1353);
    }else if(t.id=="18"){
        beat(FELIX,1,V{-29,-10,-18},1613,1629,1647,1664);
    }else if(t.id=="18~enforce"){
        beat(JUNE,0,V{10,-39,10},80,96,125,146);
    }
    if(t.id=="15"){
        // As her hands come together, lead both palms over the near
        // corner of the computer. Keep their relative pose intact.
        for(int i=766;i<=965;i++){
            float lift=1.71f*bump(766,775,778,789,i)+.73f*bump(944,952,955,965,i);
            if(lift<=0)continue;
            auto& june=t.frames.at(i).actor[JUNE];
            for(int side:{0,1})Gesture(june,side).shift(Y*lift,.478f);
        }
        // Felix rises first and then hooks his fingers over the arch.
        // Wrist keys in room space. Fitted to the hand at 1/240 s
        // intervals, with a reach limit and continuous velocity at the
        // pickup. Keep each finger in its articulated palm frame.
        static const V approach[]={
            {734.89f,805.74f,-230.92f},{751.31f,810.97f,-251.55f},{770.54f,816.34f,-276.14f},
            {792.31f,822.00f,-304.22f},{816.20f,828.07f,-335.46f},{841.93f,834.70f,-369.54f},
            {869.20f,842.02f,-406.16f},{897.72f,850.18f,-445.13f},{927.17f,859.32f,-486.35f},
            {957.26f,869.56f,-529.81f},{987.70f,881.03f,-575.52f},{1018.22f,893.86f,-623.30f},
            {1048.53f,908.21f,-672.89f},{1078.37f,924.23f,-724.03f},{1107.45f,942.04f,-776.50f},
            {1135.47f,961.62f,-830.12f},{1162.19f,982.93f,-884.75f},{1187.33f,1005.92f,-940.25f},
            {1210.67f,1030.54f,-996.50f},{1232.13f,1056.70f,-1053.50f},{1251.67f,1084.22f,-1110.95f},
            {1269.16f,1112.82f,-1168.43f},{1284.21f,1142.24f,-1225.59f},{1296.06f,1172.18f,-1282.34f},
            {1303.53f,1202.32f,-1339.02f},{1305.45f,1232.03f,-1396.38f},{1301.51f,1259.85f,-1455.26f},
            {1293.58f,1282.98f,-1515.53f},{1285.16f,1297.94f,-1575.65f},{1279.04f,1303.21f,-1632.67f},
            {1276.33f,1299.27f,-1682.43f},{1277.94f,1287.63f,-1722.10f},{1282.27f,1274.64f,-1753.45f},
            {1288.83f,1263.58f,-1774.31f},{1297.41f,1254.75f,-1782.31f},{1304.63f,1253.70f,-1781.93f}
        };
        for(int i=40;i<76;i++){
            auto& p=t.frames.at(i).actor[FELIX];
            Gesture h(p,1);
            h.shift(approach[i-40]-h.wrist.o);
            elbowArc(p,1,1.06f);
        }

        // After putting the kettle down, clear the hot arch with the
        // fingers before bringing the hand across to his chest.
        static const Stroke arc[]={
            {{1489.99f,1251.69f,-1774.55f},{1535.52f,1149.58f,-1611.29f},{11.41f,36.77f,15.82f}},
            {{1448.85f,1273.15f,-1769.92f},{1455.78f,1125.38f,-1676.04f},{16.26f,41.19f,12.56f}},
            {{1312.38f,1243.61f,-1784.88f},{1375.90f,1096.37f,-1715.54f},{9.03f,33.05f,7.77f}},
            {{1170.84f,1188.26f,-1728.58f},{1305.80f,1048.02f,-1718.18f},{-3.81f,28.47f,1.31f}},
            {{1089.92f,1138.11f,-1627.76f},{1250.32f,1042.66f,-1679.55f},{-21.00f,28.65f,-5.40f}},
            {{1068.93f,1105.62f,-1548.30f},{1223.13f,1051.73f,-1653.06f},{-40.54f,30.61f,-9.54f}},
            {{1077.42f,1088.29f,-1515.26f},{1213.59f,1050.51f,-1650.41f},{-53.59f,31.51f,-10.02f}},
            {{1092.90f,1074.96f,-1526.16f},{1234.91f,1047.60f,-1662.31f},{-53.54f,28.46f,-6.10f}}
        };
        for(int i=95;i<=130;i++){
            auto& f=t.frames.at(i).actor[FELIX];
            float at=(i-95)/35.f;
            // Make the turnover slower in the middle, after release.
            at+=.0117f*sinf(8.13f*at)*bump(.02f,.16f,.67f,.84f,at);
            Stroke::sample(arc,at).pose(f,1,ss(94,99,i));
        }
    }
}
} // namespace jf
