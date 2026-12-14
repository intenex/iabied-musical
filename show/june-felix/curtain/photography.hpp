#pragma once
#include "cast.hpp"

namespace jf::curtain {
struct Key {
    float time;
    V eye,target;
    float width,stop=0,aperture=3;
};

// Hermite interpolation in seconds. A key can hold the dolly or let it
// pass through. Project the sensor towards the subject at each sample.
inline Lens travel(float t,std::initializer_list<Key> list){
    int n=int(list.size()),k=0;
    auto p=list.begin();
    while(k<n-2&&p[k+1].time<t)++k;
    const Key &a=p[std::max(0,k-1)],&b=p[k],&c=p[k+1],&d=p[std::min(n-1,k+2)];
    float h=c.time-b.time,u=ramp(b.time,c.time,t),v=1-u;
    auto axis=[&](auto prop){
        auto first=(c.*prop-a.*prop)*((1-b.stop)*h/(c.time-a.time));
        auto last=(d.*prop-b.*prop)*((1-c.stop)*h/(d.time-b.time));
        return mix(b.*prop,c.*prop,smooth(u))+u*v*(v*first-u*last);
    };
    Lens l;
    l.eye=axis(&Key::eye);
    l.target=axis(&Key::target);
    l.width=axis(&Key::width);
    l.aperture=axis(&Key::aperture);
    l.focus=len(l.eye-l.target);
    return l;
}

struct Camera : Coverage {
    Edit edit;
    Camera(const Take& t,float aspect):Coverage(t,aspect),edit(t){}
    Lens cover(const Action& a)const{
        float t=a.time;
        switch(edit.angle(t)){
            case FAREWELL:
                return travel(t,{
                    {0.f,{-427.f,1389.f,-1909.f},{1243.f,1242.f,-1231.f},tall?878.f:1784.f,0.87f,5.10f},
                    {0.67f,{-493.f,1374.f,-1874.f},{1302.f,1191.f,-1094.f},tall?1004.f:1900.f,0.45f,4.90f},
                    {1.94f,{-896.f,1337.f,-1594.f},{1704.f,1113.f,-208.f},tall?1409.f:2395.f,0.58f,4.00f},
                    {2.84f,{-1323.f,1371.f,-1536.f},{1296.f,948.f,-387.f},tall?2026.f:3226.f,0.02f,3.60f},
                    {3.79f,{-1547.f,1256.f,-1842.f},{-244.f,957.f,-146.f},tall?1642.f:2398.f,0.29f,4.00f},
                    {4.39f,{-1693.f,1263.f,-1792.f},{-265.f,928.f,-193.f},tall?1681.f:2464.f,0.33f,4.00f},
                    {4.83f,{-1869.f,1311.f,-1548.f},{245.f,948.f,-241.f},tall?2362.f:3561.f,0.04f,3.60f},
                    {5.66f,{-1723.f,1428.f,-1104.f},{1557.f,990.f,-709.f},tall?1778.f:3140.f,0.44f,4.00f},
                    {6.61f,{-1533.f,1390.f,-959.f},{1518.f,1089.f,-714.f},tall?1631.f:2563.f,0.34f,3.80f},
                    {7.68f,{-1205.f,1384.f,-1327.f},{1220.f,1128.f,-732.f},tall?1552.f:2757.f,0.16f,3.50f},
                    {8.79f,{-1251.f,1424.f,-1917.f},{1059.f,1072.f,-1011.f},tall?1371.f:2498.f,0.02f,3.50f},
                    {9.54f,{-1409.f,1473.f,-2564.f},{510.f,1149.f,-1093.f},tall?1765.f:2519.f,0.06f,3.10f},
                    {10.13f,{-1544.f,1514.f,-3278.f},{-292.f,1190.f,-1130.f},tall?1804.f:2739.f,0.10f,3.00f},
                    {10.78f,{-1358.f,1591.f,-4340.f},{-798.f,1240.f,-1466.f},tall?1993.f:3231.f,0.13f,3.20f},
                    {11.6f,{-1018,1655,-5709},{-930,1394,-1849},tall?1770.f:3520.f,.45f,3.3f},
                    {13.3f,{-810,1890,-7870},{-742,1352,-2045},tall?2710.f:5620.f,.66f,2.9f},
                    {14.4f,{-791,1690,-7960},{-750,1232,-2000},tall?2690.f:5412.f,.31f,3.1f},
                    {17.39f,{-779,-1573,-4998},{-723,-1872,-1997},tall?1123.f:2212.f,.76f,7.1f},
                    {21.3f,{-826,-1672,-4706},{-744,-1904,-1997},tall?1048.f:2050.f,1,8.9f}
                });
            case UPLOOK:
                return travel(t,{
                    {21.3f,{-227,-7382,-4208},{1302,-8874,-5958},tall?1034.f:2571.f,.53f,9.4f},
                    {22.801f,{-37,-7366,-4301},{1194,-8861,-5976},tall?959.f:2432.f,.66f,10.4f},
                    {24.95f,{211,-7282,-4414},{1192,-8785,-5969},tall?821.f:2052.f,.34f,10.1f},
                    {26.4f,{368,-7195,-4519},{1187,-8678,-5967},tall?763.f:1597.f,1,11.2f}
                });
            case CRANE:
                return travel(t,{
                    {26.4f,{3768,street+957,-11123},{92,street+1432,-3332},tall?3294.f:7894.f,.86f,5.8f},
                    {27.374f,{2841,street+1177,-10048},{365,street+2134,-3530},tall?4310.f:8894.f,.143f,3.3f},
                    {28.56f,{1478,street+1639,-9034},{-30,street+4917,-3067},tall?5862.f:11541.f,.32f,1.6f},
                    {31.11f,{-82,-3286,-8675},{-692,80,-2755},tall?3788.f:7210.f,0,2.3f},
                    {33.34f,{-142,-2369,-6624},{-731,1196,-2940},tall?1594.f:2422.f,.626f,3.1f},
                    {35.25f,{-497,-829,-6316},{-733,1206,-2920},tall?1436.f:1958.f,.46f,4.31f},
                    {edit.groove,{-838,1494,-5508},{-747,1349,-2693},tall?1491.f:2059.f,1,4.6f}
                });
            case PAIR:
                return travel(t,{
                    {edit.groove,{-684,1382,-4912},{-732,1372,-2730},tall?1410.f:1671.f,1,5.8f},
                    {edit.child(),{-633,1458,-4749},{-727,1379,-2730},tall?1378.f:1591.f,1,6.3f}
                });
            case CHILD:
                return travel(t,{
                    {edit.child(),{876,-7073,-4187},{1191,-8521,-5977},tall?721.f:1179.f,.73f,11.5f},
                    {edit.child()+3.1f,{687,-7092,-4277},{1189,-8528,-5996},tall?648.f:1077.f,.4f,12.1f},
                    {edit.toast(),{537,-7191,-4348},{1188,-8540,-6001},tall?624.f:1011.f,1,12.2f}
                });
            case TOAST:
                return travel(t,{
                    {edit.toast(),{-592,-1486,-4522},{-717,-1900,-2097},tall?987.f:1802.f,1,9.6f},
                    {edit.company(),{-667,-1590,-4360},{-736,-1904,-2108},tall?888.f:1626.f,1,11.9f}
                });
            case COMPANY:
                return travel(t,{
                    {edit.company(),{-931,172,-10242},{-748,-116,-2498},tall?3632.f:8930.f,1,3},
                    {edit.company()+1.81f,{-1002,51,-11044},{-743,-131,-2641},tall?3672.f:10237.f,.14f,3.4f},
                    {edit.lift-.18f,{-1011,263,-13212},{-736,-141,-2815},tall?4564.f:14494.f,.71f,4.9f},
                    {edit.lift+3.52f,{-3746,5475,-15125},{-7341,7622,-2665},tall?7662.f:16600.f,.29f,1.8f},
                    {edit.lift+5.79f,{-5022,11051,-17790},{-19054,15576,-16252},tall?8663.f:19143.f,.29f,1.5f},
                    {edit.lift+7.38f,{-4182,14382,-20410},{-15172,16925,-29888},tall?8945.f:19949.f,.12f,1.5f},
                    {edit.lift+9.82f,{-2207,17114,-26345},{tall?-6762.f:-6023.f,19364,-42669},tall?10281.f:24042.f,.32f,1.4f},
                    {edit.lift+19.5f,{2764,24127,-38467},{tall?-2425.f:-1159.f,25923,-54938},tall?10253.f:23671.f,.0f,1.37f},
                    {edit.button,{9167,29813,-49087},{tall?3606.f:4832.f,31877,-65387},tall?10111.f:23233.f,.1f,1.3f},
                    {take.duration,{10218,30914,-50834},{tall?4510.f:5822.f,33174,-67145},tall?10018.f:23122.f,1,1.3f}
                });
        }
    }
    Light lights(const Action& a,Lens l)const{
        auto k=Coverage::lights(a,l);
        float t=a.time;
        // Looking back through the morning light. The diffuse table
        // bounce remains, while the lens faces away from the solar shaft.
        k.floor.chair[0].w=0;
        float streetShot=ss(-2056,-6642,l.eye.y);
        float weight=ss(-2390,-4616,l.eye.z);
        k.key=unit(mix(k.key,unit(V{-.64f,.76f,-.88f}),weight));
        k.rim=unit(mix(k.rim,unit(V{.68f,.41f,-1}),weight));
        k.keyRGB=mix(k.keyRGB,V{2.012f,1.556f,.992f},weight);
        k.skyRGB=mix(k.skyRGB,V{.608f,.699f,.918f},weight);
        k.rimRGB=mix(k.rimRGB*.37f,V{1.82f,1.046f,.517f},weight);
        float frontRoom=ss(-942,-1640,l.target.y)*ss(-5282,-3047,l.target.y);
        if(frontRoom>0){
            k.key=unit(mix(k.key,unit(V{-.853f,.514f,-1}),frontRoom));
            k.skyRGB=mix(k.skyRGB,V{.416f,.482f,.649f},frontRoom);
            k.keyRGB=mix(k.keyRGB,V{2.332f,1.709f,1.192f},frontRoom);
            k.rim=unit(mix(k.rim,unit(V{-.681f,.46f,.948f}),frontRoom));
            k.rimRGB=mix(k.rimRGB,V{1.89f,1.185f,.519f},frontRoom);
        }
        if(streetShot>0){
            k.key=unit(mix(k.key,unit(V{-.761f,.894f,.439f}),streetShot));
            k.rim=unit(mix(k.rim,unit(V{-.612f,.327f,-1}),streetShot));
            k.rimRGB=mix(k.rimRGB,V{3.673f,2.192f,1.014f},streetShot);
            k.skyRGB=mix(k.skyRGB,V{.487f,.56f,.812f},streetShot);
            k.keyRGB=mix(k.keyRGB,V{1.873f,1.566f,1.302f},streetShot);
        }
        if(a.actor[OKAFOR].visible){
            k.spout.w=2.39f;
            k.drift=four(coffeeFrame(a.actor[OKAFOR]).at({0,82,0}),1);
        }
        k.exposure*=1-.23f*ss(edit.lift+3,edit.lift+9,t);
        return k;
    }
};
} // namespace jf::curtain
