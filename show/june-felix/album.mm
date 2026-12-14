// Four photographs for the apartment, exposed by the film camera.
// No dialogue, scene renders, external people or source images are used.
#define JF_ALBUM
#include "render.hpp"
#include "portrait.hpp"
using namespace jf;
using namespace jf::studio;

namespace {
struct Album : Craft {
    using Craft::Craft;
    Lens lens;
    int photo=0;
    Light light;
    void subject(Role role,V centre,float roll,float yaw,float tilt,
                 float open,float smile,unsigned coat,unsigned tee,bool bag=false){
        Pose p=fitting(role,true);
        // Tilt through the hips, then counter-turn the head. Preserve the
        // position of the neck seam and both hands relative to the torso.
        carry(p,about(p.bone[HIPS].o,Frame{}.turn(Y,yaw*.84f).turn(Z,roll*.65f)),SPINE,WRIST_R);
        carry(p,about(p.bone[NECK].o,Frame{}.turn(Y,-yaw*.63f).turn(X,tilt).turn(Z,roll*.35f)),NECK,HEAD);
        carry(p,Frame{centre-p.skull(role).o},HIPS,FOOT_R);
        bool embrace=photo==1&&role==FELIX;
        if(embrace){
            Gesture arm(p,0);
            Frame rest=Frame::look(V{224,858,152},V{-.115f,-.12f,1});
            arm.solve(rest,1,V{178,-29,-163});
            arm.shape(0,1,{-28,3,74},{-31,-9,105},{-33,-27,121},{-34,-48,129});
            arm.shape(1,1,{-9,3,78},{-10,-11,110},{-13,-33,128},{-14,-53,132});
            arm.shape(2,1,{10,2,75},{10,-13,104},{8,-35,122},{6,-54,126});
            arm.shape(3,1,{28,-1,69},{25,-17,91},{21,-37,105},{20,-54,107});
        }
        auto& e=p.e;
        e.smile=smile;e.jaw=open;e.close=ss(.08f,0,open);e.lift=open*.46f;
        e.cheek=smile*.72f;e.squint=.271f+.332f*smile;e.stretch=.24f*smile;
        e.wry=role==ADA?.02f:.064f;e.outer=.137f;e.inner=role==ADA?.278f:.173f;
        if(role==ADA){e.squint=.36f;e.arch=.16f;e.inner=.331f;e.lift*=.817f;}
        Frame head=p.bone[HEAD];
        V local=unit(head.local(lens.eye));
        e.gazeX=.794f*atan2f(local.x,local.z);
        e.gazeY=.819f*asinf(local.y)+.003f;
        p.convergence=.42f;
        Costume model(g,role,p);
        model.outer.c=rgb(coat);model.tee.c=rgb(tee);
        model.neck();model.tops();
        if(bag)model.schoolbag();
        for(int i=0;i<2;i++){
            int j=i?UPPER_R:UPPER_L;
            model.limb(p.bone[j].o,p.bone[j+1].o,p.bone[j+2].o,i?-1:1,true);
        }
        if(embrace)Hand(g,p,model.face,model.w,0).build();
        Scope skull(g,model.head);
        Groom(model.face,g,p.fringe,p.knot).portrait();
    }
    void lights(V key,bool evening=false){
        light.center=V{0,1120,0};
        light.span=947;
        light.key=unit(key);
        light.keyRGB=evening?V{2.18f,1.297f,.943f}:V{2.12f,1.793f,1.591f};
        light.skyRGB=evening?V{.283f,.371f,.512f}:V{.447f,.501f,.692f};
        light.rim=unit(V{-key.x,.443f,-.716f});
        light.rimRGB=evening?V{1.15f,.619f,.315f}:V{1.466f,1.154f,.924f};
        light.exposure=.621f;
    }
    void picnic(bool autumn){
        Dice seed{autumn?2431u:52377u};
        box({0,1070,-6028},{14215,11598,368},0,Paint(0x92cae5,LAMP,2.37f));
        for(int i=0;i<23;i++){
            float x=seed.sym()*2650,z=-2791+seed.sym()*1413;
            g.curve({Q{x,-800,z,58},Q{x+49,1324,z,74},
                    Q{x+seed.sym()*333,4139,z,28}},walnut,12,7);
            unsigned leaf=autumn?(i%2?0xe89144:0x975234):(i%2?0x48704c:0x97a65f);
            for(int j=0;j<14;j++){
                float a=x+seed.sym()*595;
                float y=1730+seed.sym()*1114;
                V tint=rgb(leaf)*seed.range(.39f,1.39f);
                g.oval({a,y,z},{seed.range(71,247),seed.range(52,154),143},Paint(tint),10,7);
                for(int k=0;k<94;k++){
                    float px=a+seed.sym()*221,py=y+seed.sym()*183;
                    float r=seed.range(13,48);
                    V col=tint*seed.range(.65f,1.362f);
                    float angle=seed.sym()*jf::pi;
                    Frame leaf=Frame{{px,py,z+seed.range(92,384)}}.turn(Z,angle).turn(X,seed.sym());
                    g.patch(3,4,[&](float u,float v){
                        float rib=1-fabsf(2*u-1);
                        V pt=leaf.at(V{1.15f*(u-.5f)*(.08f+sinf(.98f*jf::pi*v)),
                                      2*v-1,rib*.18f+.193f*v*v}*r);
                        return Vertex(pt,Paint(col*(.88f+.18f*v)));
                    });
                }
                if(seed()>.22f){
                    V point={a+seed.sym()*174,y-156,z+217};
                    g.oval(point,vec(seed.range(5,36)),Paint(0xffecc2,LAMP,seed.range(1.2f,4.73f)),8,5);
                }
            }
        }
    }
    void pier(){
        box({0,2023,-5814},{12912,6018,89},0,Paint(photo==1?0xec8a57:0x5399c8,LAMP,1.23f));
        box({0,-984,-5399},{12704,4051,217},0,Paint(0x427381,LAMP,.84f));
        g.oval({photo==1?761.f:-1291.f,photo==1?2096.f:1436.f,-5400},vec(361),Paint(0xffdf76,LAMP,5.96f),52,31);
        Dice seed{35737};
        for(int i=0;i<163;i++){
            float x=seed.sym()*2050;
            float y=1009-seed()*863;
            g.oval({x,y,-5099},{seed.range(62,421),seed.range(4,23),19},
                Paint(fabsf(x-790)<450?0xffca67:0xb3dad6,LAMP,seed.range(.38f,1.72f)),9,5);
        }
        for(int i=0;i<19;i++){
            float x=i*280.f-2618;
            box({x,452,-1244},{52,991,58},6,honey);
            float y=1647+.000107f*x*x;
            g.oval({x,y,-1258},vec(18),Paint(0xffd7a4,LAMP,6),13,8);
        }
        g.rod({-2604,938,-1244},{2604,938,-1244},56,honey,18);
        g.tube(84,6,[&](float t){
            float x=t*5700-2670;
            return Q{x,1679+.000107f*x*x,-1258,4.8f};
        },carbon,Y);
    }
    void take(int index){
        g.reset();photo=index;
        if(index==0){
            lens=Lens{{-79,1292,1551},{0,996,94},705,1387,6,.047f};
            lights(V{.79f,.61f,.91f});
            picnic(true);
            subject(JUNE,{-169,1114,28},-.22f,.395f,-.046f,.313f,.679f,0x557686,0xa93d36);
            subject(FELIX,{147,1143,-8},.197f,-.41f,-.056f,.168f,.649f,0x4c5649,0xe5cfa2);
            subject(ADA,{4,914,217},-.082f,-.042f,-.143f,.278f,.532f,0xa54146,0xffdb8c);
        }else if(index==1){
            lens=Lens{{38,1118,1425},{-13,1046,61},686,1279,5.6f,-.069f};
            lights(V{-.72f,.53f,1.19f},true);
            pier();
            subject(FELIX,{-142,1135,0},-.25f,.181f,-.023f,.296f,.773f,0x42627d,0xd9c59d);
            subject(ADA,{97,971,206},.13f,-.272f,-.12f,.31f,.54f,0x578285,0xeaddac);
        }else if(index==2){
            lens=Lens{{0,1113,1628},{0,1051,42},482,1521,8.4f,-.058f};
            lights(V{-.57f,.38f,.73f});
            picnic(false);
            subject(ADA,{-17,1129,39},.103f,-.377f,.079f,.17f,.548f,0xd19234,0xacc4ba,true);
        }else{
            lens=Lens{{-27,1166,1392},{0,1030,51},665,1291,8,.043f};
            lights(V{-.932f,.49f,1.28f});
            pier();
            subject(JUNE,{123,1114,108},.063f,-.292f,.025f,.127f,.436f,0x954347,0xb5c6ae);
            subject(FELIX,{-127,1147,-37},-.189f,.292f,-.022f,.325f,.691f,0x334c67,0xcf916a);
        }
    }
};
}
int main(int argc,const char** argv){
    @autoreleasepool {
        try{
            int w=argc>1?atoi(argv[1]):880,samples=argc>2?atoi(argv[2]):16;
            if(w<44||w>1760||w%22||samples<1||samples>32)return 2;
            Renderer camera(w,w/22*25,2048);
            Mesh g;
            Album album{g};
            for(int i=0;i<4;i++){
                album.take(i);
                camera.render(g,album.lens,album.light,samples);
                camera.write(stdout);
            }
            return 0;
        }catch(const std::exception& e){
            fprintf(stderr,"%s\n",e.what());
            return 1;
        }
    }
}
